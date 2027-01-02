import ExpoModulesCore
import ImageIO
import Vision

public class TextReaderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TextReader")

    // Async functions run on a background queue, so reading never blocks the UI.
    AsyncFunction("readLines") { (uri: URL) -> [[String: Any]] in
      let english = request(for: "en-US")
      let hindi = try english.supportedRecognitionLanguages().contains("hi-IN") ? request(for: "hi-IN") : nil
      let handler = VNImageRequestHandler(url: uri, orientation: try orientation(of: uri))
      do {
        try handler.perform([english, hindi].compactMap { $0 })
      } catch {
        throw PictureUnreadableException().causedBy(error)
      }

      let rupees = (hindi?.results ?? []).filter(hasRupees)
      return (english.results ?? []).compactMap { line in
        guard let best = line.topCandidates(1).first else { return nil }
        let box = line.boundingBox
        let middle = CGPoint(x: box.midX, y: box.midY)
        let sameInHindi = rupees.first { $0.boundingBox.contains(middle) }
        return [
          "text": sameInHindi?.topCandidates(1).first?.string ?? best.string,
          "x": box.minX,
          // Vision measures up from the bottom.
          "y": 1 - box.maxY,
          "width": box.width,
          "height": box.height,
          "confidence": Double(best.confidence),
        ]
      }
    }
  }

  private func request(for language: String) -> VNRecognizeTextRequest {
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.recognitionLanguages = [language]
    // It turns numbers and names into the words they look like.
    request.usesLanguageCorrection = false
    return request
  }

  /// Only the Hindi reader knows the rupee sign. The English one takes it for a 7 or a 3, and is sure
  /// of it. Everything else is better in English.
  private func hasRupees(_ line: VNRecognizedTextObservation) -> Bool {
    guard let text = line.topCandidates(1).first?.string, text.contains("₹") else { return false }
    return !text.unicodeScalars.contains { (0x0900...0x097F).contains($0.value) }
  }

  /// Which way up the picture was taken. Also makes sure that it is one.
  private func orientation(of uri: URL) throws -> CGImagePropertyOrientation {
    guard let source = CGImageSourceCreateWithURL(uri as CFURL, nil),
      let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any]
    else {
      throw PictureUnreadableException()
    }
    let value = properties[kCGImagePropertyOrientation] as? UInt32 ?? 1
    return CGImagePropertyOrientation(rawValue: value) ?? .up
  }
}

internal final class PictureUnreadableException: Exception, @unchecked Sendable {
  override var code: String { "ERR_PICTURE_UNREADABLE" }
  override var reason: String { "The picture could not be read" }
}
