import ExpoModulesCore
import PDFKit

private let maxHeight: CGFloat = 4096

public class PdfPagesModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PdfPages")

    // Async functions run on a background queue, so rendering never blocks the UI.
    AsyncFunction("getPageCount") { (uri: URL) -> Int in
      try open(uri).pageCount
    }

    AsyncFunction("renderPage") { (uri: URL, index: Int, width: Double, destination: URL) -> [String: Double] in
      let document = try open(uri)
      guard let page = document.page(at: index) else {
        throw PdfUnreadableException()
      }

      var size = page.bounds(for: .cropBox).size
      if page.rotation % 180 != 0 {
        size = CGSize(width: size.height, height: size.width)
      }
      guard size.width > 0, size.height > 0 else {
        throw PdfUnreadableException()
      }

      let scale = min(CGFloat(width) / size.width, maxHeight / size.height)
      let pixels = CGSize(width: (size.width * scale).rounded(), height: (size.height * scale).rounded())
      let format = UIGraphicsImageRendererFormat()
      format.scale = 1
      format.opaque = true

      let data = UIGraphicsImageRenderer(size: pixels, format: format).jpegData(withCompressionQuality: 0.85) { context in
        UIColor.white.setFill()
        context.fill(CGRect(origin: .zero, size: pixels))
        context.cgContext.translateBy(x: 0, y: pixels.height)
        context.cgContext.scaleBy(x: scale, y: -scale)
        page.draw(with: .cropBox, to: context.cgContext)
      }
      try data.write(to: destination, options: .atomic)
      return ["width": pixels.width, "height": pixels.height]
    }
  }

  private func open(_ uri: URL) throws -> PDFDocument {
    guard let document = PDFDocument(url: uri) else {
      throw PdfUnreadableException()
    }
    if document.isLocked {
      throw PdfLockedException()
    }
    guard document.pageCount > 0 else {
      throw PdfUnreadableException()
    }
    return document
  }
}

internal final class PdfLockedException: Exception, @unchecked Sendable {
  override var code: String { "ERR_PDF_LOCKED" }
  override var reason: String { "The PDF is protected with a password" }
}

internal final class PdfUnreadableException: Exception, @unchecked Sendable {
  override var code: String { "ERR_PDF_UNREADABLE" }
  override var reason: String { "The PDF could not be read" }
}
