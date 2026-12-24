import CoreImage
import Vision

/// A page's corners from 0 to 1, with 0 at the top left.
struct FoundPage {
  let corners: PageCorners

  init(_ page: VNRectangleObservation) {
    let point = { (corner: CGPoint) in PagePoint(x: corner.x, y: 1 - corner.y) }
    corners = PageCorners(
      topLeft: point(page.topLeft), topRight: point(page.topRight),
      bottomRight: point(page.bottomRight), bottomLeft: point(page.bottomLeft))
  }

  /// The share of the picture that the page covers.
  var area: Double {
    let ring = [corners.topLeft, corners.topRight, corners.bottomRight, corners.bottomLeft]
    let twice = ring.indices.reduce(0.0) { sum, index in
      let next = ring[(index + 1) % ring.count]
      return sum + ring[index].x * next.y - next.x * ring[index].y
    }
    return abs(twice) / 2
  }
}

enum PageFinder {
  /// Smaller things are more likely to be a card, a label or a window than the page someone means.
  private static let smallestArea = 0.07
  private static let lowestConfidence: Float = 0.6

  static func find(in handler: VNImageRequestHandler) -> FoundPage? {
    #if targetEnvironment(simulator)
      // The trained model runs in the simulator, but finds the same wrong place in every picture.
      return rectangle(in: handler)
    #else
      return document(in: handler) ?? rectangle(in: handler)
    #endif
  }

  /// Trained on papers, and not confused by tables, text or a busy desk.
  private static func document(in handler: VNImageRequestHandler) -> FoundPage? {
    let request = VNDetectDocumentSegmentationRequest()
    guard (try? handler.perform([request])) != nil else { return nil }
    return best(of: request.results)
  }

  /// Looks for straight edges, when the trained model cannot run or sees no paper.
  private static func rectangle(in handler: VNImageRequestHandler) -> FoundPage? {
    let request = VNDetectRectanglesRequest()
    request.minimumAspectRatio = 0.2
    request.maximumAspectRatio = 1
    request.minimumSize = 0.25
    request.quadratureTolerance = 35
    request.maximumObservations = 4
    guard (try? handler.perform([request])) != nil else { return nil }
    return best(of: request.results)
  }

  private static func best(of results: [VNRectangleObservation]?) -> FoundPage? {
    return (results ?? [])
      .filter { $0.confidence >= lowestConfidence }
      .map(FoundPage.init)
      .filter { $0.area >= smallestArea }
      .max { $0.area < $1.area }
  }
}
