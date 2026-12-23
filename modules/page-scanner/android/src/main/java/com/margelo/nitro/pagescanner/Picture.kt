package com.margelo.nitro.pagescanner

import android.net.Uri
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import org.opencv.core.Core
import org.opencv.core.CvType
import org.opencv.core.Mat
import org.opencv.core.MatOfInt
import org.opencv.core.MatOfPoint2f
import org.opencv.core.Point
import org.opencv.core.Size
import org.opencv.imgcodecs.Imgcodecs
import org.opencv.imgproc.Imgproc

object Picture {
  private const val QUALITY = 82

  /** Opens a picture the right way up: OpenCV turns it as its EXIF data says. */
  fun open(path: String): Mat {
    val picture = Imgcodecs.imread(filePath(path), Imgcodecs.IMREAD_COLOR)
    if (picture.empty()) throw Error("The picture could not be read")
    return picture
  }

  fun write(page: Mat, destination: String): PageSize {
    val written = MatOfInt(Imgcodecs.IMWRITE_JPEG_QUALITY, QUALITY)
      .using { Imgcodecs.imwrite(filePath(destination), page, it) }
    if (!written) throw Error("The page could not be written")
    return PageSize(page.cols().toDouble(), page.rows().toDouble())
  }

  /** Straightens the page inside `corners`, no larger than `maxSize` on its long side. */
  fun flattened(picture: Mat, corners: PageCorners, maxSize: Double): Mat {
    val pixels = listOf(corners.topLeft, corners.topRight, corners.bottomRight, corners.bottomLeft)
      .map { Point(it.x * picture.cols(), it.y * picture.rows()) }
    val (topLeft, topRight, bottomRight, bottomLeft) = pixels
    val width = max(distance(topLeft, topRight), distance(bottomLeft, bottomRight))
    val height = max(distance(topLeft, bottomLeft), distance(topRight, bottomRight))
    val scale = min(1.0, maxSize / max(width, height))
    val size = Size(
      max(1.0, (width * scale).roundToInt().toDouble()),
      max(1.0, (height * scale).roundToInt().toDouble()),
    )
    val page = Mat()
    if (corners.isWholePicture) {
      Imgproc.resize(picture, page, size, 0.0, 0.0, Imgproc.INTER_AREA)
      return page
    }
    val flat = MatOfPoint2f(
      Point(0.0, 0.0), Point(size.width, 0.0), Point(size.width, size.height), Point(0.0, size.height)
    )
    MatOfPoint2f(*pixels.toTypedArray()).using { from ->
      flat.using { to ->
        Imgproc.getPerspectiveTransform(from, to).using {
          Imgproc.warpPerspective(picture, page, it, size, Imgproc.INTER_LINEAR, Core.BORDER_REPLICATE)
        }
      }
    }
    return page
  }

  /** Quarter turns clockwise. */
  fun turned(page: Mat, turns: Int): Mat {
    val turn = when (turns.mod(4)) {
      1 -> Core.ROTATE_90_CLOCKWISE
      2 -> Core.ROTATE_180
      3 -> Core.ROTATE_90_COUNTERCLOCKWISE
      else -> return page
    }
    return Mat().also { Core.rotate(page, it, turn) }
  }

  fun looking(page: Mat, look: PageLook): Mat = when (look) {
    PageLook.ORIGINAL -> page
    PageLook.CLEAN -> dividedByPaper(page).then { curved(it, black = 0.12, white = 0.95) }
    PageLook.MONO -> {
      val grey = Mat()
      Imgproc.cvtColor(page, grey, Imgproc.COLOR_BGR2GRAY)
      grey.then(::dividedByPaper).then { curved(it, black = 0.3, white = 0.8) }
    }
  }

  /**
   * Removes shadows and tint: every part is compared with the paper around it. The paper is what is
   * left of a small copy once the dark ink is replaced by its lighter surroundings.
   */
  private fun dividedByPaper(page: Mat): Mat {
    val scale = 320.0 / max(page.cols(), page.rows())
    val paper = Mat()
    paper.using {
      Imgproc.resize(page, paper, Size(), scale, scale, Imgproc.INTER_AREA)
      Imgproc.getStructuringElement(Imgproc.MORPH_RECT, Size(25.0, 25.0))
        .using { Imgproc.dilate(paper, paper, it) }
      Imgproc.GaussianBlur(paper, paper, Size(0.0, 0.0), 9.0)
      Imgproc.resize(paper, paper, page.size(), 0.0, 0.0, Imgproc.INTER_LINEAR)
      return Mat().also { Core.divide(page, paper, it, 255.0) }
    }
  }

  /** Sends everything darker than `black` to black, and lighter than `white` to white. */
  private fun curved(page: Mat, black: Double, white: Double): Mat {
    val levels = ByteArray(256) { level ->
      val along = ((level / 255.0 - black) / (white - black)).coerceIn(0.0, 1.0)
      (along * along * (3 - 2 * along) * 255).roundToInt().toByte()
    }
    return Mat(1, 256, CvType.CV_8UC1).using { table ->
      table.put(0, 0, levels)
      Mat().also { Core.LUT(page, table, it) }
    }
  }

  private fun distance(a: Point, b: Point) = hypot(a.x - b.x, a.y - b.y)

  private fun filePath(path: String) = if (path.startsWith("file:")) Uri.parse(path).path ?: path else path

  private val PageCorners.isWholePicture
    get() = topLeft.isAt(0, 0) && topRight.isAt(1, 0) && bottomRight.isAt(1, 1) && bottomLeft.isAt(0, 1)

  private fun PagePoint.isAt(x: Int, y: Int) = kotlin.math.abs(this.x - x) < 0.001 && kotlin.math.abs(this.y - y) < 0.001
}
