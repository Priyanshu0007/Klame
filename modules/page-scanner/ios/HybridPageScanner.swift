import CoreImage
import Foundation
import NitroModules
import Vision
import VisionCamera

final class HybridPageScanner: HybridPageScannerSpec {
  /// Pictures are large, so only one is worked on at a time.
  private static let pictures = DispatchQueue(label: "page-scanner.pictures", qos: .userInitiated)

  private let switchboard = FindingSwitch()

  var finding: Bool {
    get { switchboard.isOn }
    set { switchboard.isOn = newValue }
  }

  func createFinder(onPage: @escaping (_ corners: PageCorners?) -> Void) throws -> any HybridCameraOutputSpec {
    return PageFinderOutput(finding: switchboard, onPage: onPage)
  }

  func findPage(path: String) throws -> Promise<PageCorners?> {
    return Promise.parallel(Self.pictures) {
      let picture = try Picture.open(path)
      return PageFinder.find(in: VNImageRequestHandler(ciImage: picture))?.corners
    }
  }

  func flatten(
    path: String, corners: PageCorners, turns: Double, look: PageLook, maxSize: Double, destination: String
  ) throws -> Promise<PageSize> {
    return Promise.parallel(Self.pictures) {
      let page = try Picture.open(path)
        .flattened(to: corners)
        .turned(Int(turns))
        .fitted(to: maxSize)
        .looking(look)
      return try Picture.write(page, look: look, to: destination)
    }
  }
}

/// Read from the camera's queue and written from JavaScript's.
final class FindingSwitch {
  private let lock = NSLock()
  private var on = true

  var isOn: Bool {
    get { lock.withLock { on } }
    set { lock.withLock { on = newValue } }
  }
}
