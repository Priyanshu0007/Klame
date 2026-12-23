import AVFoundation
import NitroModules
import Vision
import VisionCamera

/// Receives the camera's frames and reports where the page is. Runs on its own queue, and frames
/// that arrive while it is busy are dropped, so the preview never waits for it.
final class PageFinderOutput: HybridCameraOutputSpec, NativeCameraOutput {
  /// Often enough to follow a hand, and easy on the battery.
  private static let interval = 1.0 / 20

  private let finding: FindingSwitch
  private let onPage: (PageCorners?) -> Void
  private let queue = DispatchQueue(label: "page-scanner.finder", qos: .userInitiated)
  private var receiver: FrameReceiver?
  private var lastFrame = 0.0

  let output = AVCaptureVideoDataOutput()
  let requiresAudioInput = false
  let requiresDepthFormat = false
  let mediaType: MediaType = .video
  let streamType: StreamType = .video
  var outputOrientation: CameraOrientation = .up

  /// The same shape as the photo, so the two see the same thing.
  var targetResolution: ResolutionRule { .closestTo(Size(width: 960, height: 1280)) }

  var currentResolution: Size? {
    return output.connection(with: .video)?.inputStreamResolution
  }

  init(finding: FindingSwitch, onPage: @escaping (PageCorners?) -> Void) {
    self.finding = finding
    self.onPage = onPage
    super.init()

    let receiver = FrameReceiver { [weak self] frame in self?.look(at: frame) }
    self.receiver = receiver
    output.setSampleBufferDelegate(receiver, queue: queue)
    output.alwaysDiscardsLateVideoFrames = true
    if #available(iOS 17.0, *) {
      output.automaticallyConfiguresOutputBufferDimensions = false
      output.deliversPreviewSizedOutputBuffers = true
    }
  }

  func configure(config: OutputConfiguration) {
    output.connection(with: .video)?.preferredVideoStabilizationMode = .off
  }

  private func look(at frame: CMSampleBuffer) {
    let time = CMSampleBufferGetPresentationTimeStamp(frame).seconds
    guard finding.isOn, time - lastFrame >= Self.interval,
      let pixels = CMSampleBufferGetImageBuffer(frame)
    else { return }
    lastFrame = time
    // Frames are left in the sensor's own orientation, which is what camera coordinates use.
    onPage(PageFinder.find(in: VNImageRequestHandler(cvPixelBuffer: pixels))?.corners)
  }
}

private final class FrameReceiver: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
  private let onFrame: (CMSampleBuffer) -> Void

  init(onFrame: @escaping (CMSampleBuffer) -> Void) {
    self.onFrame = onFrame
  }

  func captureOutput(
    _ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection
  ) {
    onFrame(sampleBuffer)
  }
}
