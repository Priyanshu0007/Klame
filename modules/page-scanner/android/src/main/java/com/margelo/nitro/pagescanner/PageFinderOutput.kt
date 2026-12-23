package com.margelo.nitro.pagescanner

import android.graphics.Matrix
import android.util.Size
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.resolutionselector.AspectRatioStrategy
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import com.margelo.nitro.camera.CameraOrientation
import com.margelo.nitro.camera.HybridCameraOutputSpec
import com.margelo.nitro.camera.MediaType
import com.margelo.nitro.camera.MirrorMode
import com.margelo.nitro.camera.public.NativeCameraOutput
import java.util.concurrent.Executors
import org.opencv.core.CvType
import org.opencv.core.Mat

/**
 * Receives the camera's frames and reports where the page is. Runs on its own thread, and only the
 * latest frame waits for it, so the preview never does.
 */
class PageFinderOutput(
  private val finding: () -> Boolean,
  private val onPage: (PageCorners?) -> Unit,
) : HybridCameraOutputSpec(), ImageAnalysis.Analyzer, NativeCameraOutput {
  override val mediaType = MediaType.VIDEO
  override val mirrorMode = MirrorMode.AUTO
  override var outputOrientation = CameraOrientation.UP
  override val currentResolution
    get() = analysis?.resolutionInfo?.resolution?.let {
      com.margelo.nitro.camera.Size(it.width.toDouble(), it.height.toDouble())
    }

  private val executor = Executors.newSingleThreadExecutor()
  private var analysis: ImageAnalysis? = null
  private var lastFrame = 0L

  override fun createUseCase(
    mirrorMode: MirrorMode,
    config: NativeCameraOutput.Config,
  ): NativeCameraOutput.PreparedUseCase {
    val resolution = ResolutionSelector.Builder()
      // The same shape as the photo, so the two see the same thing.
      .setAspectRatioStrategy(AspectRatioStrategy.RATIO_4_3_FALLBACK_AUTO_STRATEGY)
      .setResolutionStrategy(
        ResolutionStrategy(Size(960, 720), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER)
      )
      .build()
    val analysis = ImageAnalysis.Builder()
      .setResolutionSelector(resolution)
      .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
      .build()
    return NativeCameraOutput.PreparedUseCase(analysis) {
      this.analysis = analysis
      analysis.setAnalyzer(executor, this)
    }
  }

  override fun analyze(image: ImageProxy) {
    image.use {
      val time = image.imageInfo.timestamp
      if (!finding() || time - lastFrame < INTERVAL) return
      lastFrame = time
      val toCamera = Matrix()
      image.imageInfo.sensorToBufferTransformMatrix.invert(toCamera)
      val brightness = image.planes[0]
      val corners = Mat(image.height, image.width, CvType.CV_8UC1, brightness.buffer, brightness.rowStride.toLong())
        .using { PageFinder.find(it) }
      onPage(
        corners?.toCorners { x, y ->
          val point = floatArrayOf(x.toFloat(), y.toFloat())
          toCamera.mapPoints(point)
          PagePoint(point[0].toDouble(), point[1].toDouble())
        }
      )
    }
  }

  override fun dispose() {
    super.dispose()
    analysis?.clearAnalyzer()
    executor.shutdown()
  }

  private companion object {
    /** In nanoseconds. Often enough to follow a hand, and easy on the battery. */
    const val INTERVAL = 50_000_000L
  }
}
