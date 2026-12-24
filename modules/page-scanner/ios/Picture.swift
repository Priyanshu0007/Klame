import CoreImage
import CoreImage.CIFilterBuiltins
import NitroModules

enum Picture {
  private static let context = CIContext(options: [.cacheIntermediates: false])
  private static let quality = 0.82

  /// Opens a picture the right way up.
  static func open(_ path: String) throws -> CIImage {
    let file = path.hasPrefix("file:") ? URL(string: path) : URL(fileURLWithPath: path)
    guard let file, let picture = CIImage(contentsOf: file, options: [.applyOrientationProperty: true]) else {
      throw RuntimeError.error(withMessage: "The picture could not be read")
    }
    return picture
  }

  static func write(_ page: CIImage, look: PageLook, to destination: String) throws -> PageSize {
    let file = destination.hasPrefix("file:") ? URL(string: destination) : URL(fileURLWithPath: destination)
    let space = CGColorSpace(name: look == .mono ? CGColorSpace.genericGrayGamma2_2 : CGColorSpace.sRGB)
    guard let file, let space else {
      throw RuntimeError.error(withMessage: "The page cannot be written there")
    }
    let options = [
      CIImageRepresentationOption(rawValue: kCGImageDestinationLossyCompressionQuality as String): quality
    ]
    try context.writeJPEGRepresentation(of: page, to: file, colorSpace: space, options: options)
    return PageSize(width: page.extent.width, height: page.extent.height)
  }
}

extension CIImage {
  func flattened(to corners: PageCorners) -> CIImage {
    if corners.isWholePicture { return self }
    let point = { (corner: PagePoint) in
      CGPoint(
        x: self.extent.minX + corner.x * self.extent.width,
        y: self.extent.minY + (1 - corner.y) * self.extent.height)
    }
    let filter = CIFilter.perspectiveCorrection()
    filter.inputImage = self
    filter.topLeft = point(corners.topLeft)
    filter.topRight = point(corners.topRight)
    filter.bottomRight = point(corners.bottomRight)
    filter.bottomLeft = point(corners.bottomLeft)
    return (filter.outputImage ?? self).atOrigin
  }

  /// Quarter turns clockwise.
  func turned(_ turns: Int) -> CIImage {
    switch ((turns % 4) + 4) % 4 {
    case 1: return oriented(.right).atOrigin
    case 2: return oriented(.down).atOrigin
    case 3: return oriented(.left).atOrigin
    default: return self
    }
  }

  /// Makes a picture smaller so that its long side fits. Never makes it larger.
  func fitted(to maxSize: Double) -> CIImage {
    let scale = min(1, maxSize / max(extent.width, extent.height))
    let filter = CIFilter.lanczosScaleTransform()
    filter.inputImage = clampedToExtent()
    filter.scale = Float(scale)
    let size = CGSize(
      width: max(1, (extent.width * scale).rounded()), height: max(1, (extent.height * scale).rounded()))
    return (scale < 1 ? filter.outputImage ?? self : self).cropped(to: CGRect(origin: .zero, size: size))
  }

  func looking(_ look: PageLook) -> CIImage {
    switch look {
    case .original: return self
    case .clean: return dividedByPaper.curved(black: 0.12, white: 0.95)
    case .mono: return grey.dividedByPaper.curved(black: 0.3, white: 0.8)
    }
  }

  private var atOrigin: CIImage {
    return transformed(by: CGAffineTransform(translationX: -extent.minX, y: -extent.minY))
  }

  private var grey: CIImage {
    return applyingFilter("CIColorControls", parameters: [kCIInputSaturationKey: 0])
  }

  /// Removes shadows and tint: every part is compared with the paper around it. The paper is what
  /// is left of a small copy once the dark ink is replaced by its lighter surroundings.
  private var dividedByPaper: CIImage {
    let scale = 320 / max(extent.width, extent.height)
    let small = clampedToExtent().transformed(by: CGAffineTransform(scaleX: scale, y: scale))
    let paper = small
      .applyingFilter("CIMorphologyRectangleMaximum", parameters: ["inputWidth": 25, "inputHeight": 25])
      .applyingFilter("CIGaussianBlur", parameters: [kCIInputRadiusKey: 9])
      .transformed(by: CGAffineTransform(scaleX: 1 / scale, y: 1 / scale))
      .cropped(to: extent)
    return paper.applyingFilter("CIDivideBlendMode", parameters: [kCIInputBackgroundImageKey: self])
      .cropped(to: extent)
  }

  /// Sends everything darker than `black` to black, and lighter than `white` to white.
  private func curved(black: Double, white: Double) -> CIImage {
    let middle = (black + white) / 2
    let filter = CIFilter.toneCurve()
    filter.inputImage = self
    filter.point0 = CGPoint(x: 0, y: 0)
    filter.point1 = CGPoint(x: black, y: 0)
    filter.point2 = CGPoint(x: middle, y: 0.5)
    filter.point3 = CGPoint(x: white, y: 1)
    filter.point4 = CGPoint(x: 1, y: 1)
    return (filter.outputImage ?? self).cropped(to: extent)
  }
}

extension PageCorners {
  fileprivate var isWholePicture: Bool {
    let near = { (corner: PagePoint, x: Double, y: Double) in abs(corner.x - x) < 0.001 && abs(corner.y - y) < 0.001 }
    return near(topLeft, 0, 0) && near(topRight, 1, 0) && near(bottomRight, 1, 1) && near(bottomLeft, 0, 1)
  }
}
