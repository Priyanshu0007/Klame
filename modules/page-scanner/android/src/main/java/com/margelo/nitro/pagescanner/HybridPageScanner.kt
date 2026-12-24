package com.margelo.nitro.pagescanner

import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.margelo.nitro.camera.HybridCameraOutputSpec
import com.margelo.nitro.core.Promise
import org.opencv.android.OpenCVLoader
import org.opencv.core.Mat
import org.opencv.imgproc.Imgproc

@DoNotStrip
@Keep
class HybridPageScanner : HybridPageScannerSpec() {
  init {
    check(OpenCVLoader.initLocal()) { "OpenCV could not be loaded" }
  }

  /** Read from the camera's thread and written from JavaScript's. */
  @Volatile
  override var finding = true

  /** Pictures are large, so only one is worked on at a time. */
  private val pictures = Any()

  override fun createFinder(onPage: (corners: PageCorners?) -> Unit): HybridCameraOutputSpec =
    PageFinderOutput({ finding }, onPage)

  override fun findPage(path: String): Promise<PageCorners?> = Promise.parallel {
    synchronized(pictures) {
      Picture.open(path).using { picture ->
        val grey = Mat()
        Imgproc.cvtColor(picture, grey, Imgproc.COLOR_BGR2GRAY)
        grey.using { PageFinder.find(it) }?.toCorners { x, y ->
          PagePoint(x / picture.cols(), y / picture.rows())
        }
      }
    }
  }

  override fun flatten(
    path: String,
    corners: PageCorners,
    turns: Double,
    look: PageLook,
    maxSize: Double,
    destination: String,
  ): Promise<PageSize> = Promise.parallel {
    synchronized(pictures) {
      Picture.open(path)
        .then { Picture.flattened(it, corners, maxSize) }
        .then { Picture.turned(it, turns.toInt()) }
        .then { Picture.looking(it, look) }
        .using { Picture.write(it, destination) }
    }
  }
}
