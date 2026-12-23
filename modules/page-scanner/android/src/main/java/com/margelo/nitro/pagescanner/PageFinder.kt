package com.margelo.nitro.pagescanner

import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import org.opencv.core.Mat
import org.opencv.core.MatOfInt
import org.opencv.core.MatOfPoint
import org.opencv.core.MatOfPoint2f
import org.opencv.core.Point
import org.opencv.core.Size
import org.opencv.imgproc.Imgproc

/** Finds the largest four-sided shape in a grey picture. */
object PageFinder {
  /** Enough detail for a page, and only a few milliseconds of work. */
  private const val LONG_SIDE = 480.0

  /** Smaller things are more likely to be a card, a label or a window than the page someone means. */
  private const val SMALLEST_AREA = 0.12

  /** The cosine of the sharpest corner a page seen from an angle can have. */
  private const val SHARPEST_CORNER = 0.5

  /** The corners clockwise from the top left, in the picture's own pixels. */
  fun find(picture: Mat): List<Point>? {
    val scale = min(1.0, LONG_SIDE / max(picture.cols(), picture.rows()))
    val small = Mat()
    Imgproc.resize(picture, small, Size(), scale, scale, Imgproc.INTER_AREA)
    return small.using { search(it) }
      ?.map { Point(it.x / scale, it.y / scale) }
      ?.let(::clockwise)
  }

  private fun search(picture: Mat): List<Point>? {
    Imgproc.GaussianBlur(picture, picture, Size(5.0, 5.0), 0.0)
    // Replaces ink with the paper around it, so that text and tables have no edges.
    Imgproc.getStructuringElement(Imgproc.MORPH_RECT, Size(11.0, 11.0))
      .using { Imgproc.morphologyEx(picture, picture, Imgproc.MORPH_CLOSE, it) }

    var best: Shape? = null
    val mask = Mat()
    mask.using {
      // Bright paper on a darker table.
      val split = Imgproc.threshold(picture, mask, 0.0, 255.0, Imgproc.THRESH_BINARY + Imgproc.THRESH_OTSU)
      best = bestShape(mask, best)
      // Clear edges, then faint ones, such as white paper on a white table.
      for (strength in listOf(max(60.0, split * 0.6), 30.0)) {
        Imgproc.Canny(picture, mask, strength * 0.4, strength)
        Imgproc.getStructuringElement(Imgproc.MORPH_RECT, Size(3.0, 3.0))
          .using { Imgproc.dilate(mask, mask, it) }
        best = bestShape(mask, best)
      }
    }
    return best?.corners
  }

  private class Shape(val corners: List<Point>, val score: Double)

  private fun bestShape(mask: Mat, known: Shape?): Shape? {
    var best = known
    val outlines = mutableListOf<MatOfPoint>()
    val levels = Mat()
    Imgproc.findContours(mask, outlines, levels, Imgproc.RETR_LIST, Imgproc.CHAIN_APPROX_SIMPLE)
    levels.release()
    for (outline in outlines) {
      val shape = outline.using { shapeOf(it, mask.cols(), mask.rows()) } ?: continue
      if (shape.score > (best?.score ?: 0.0)) best = shape
    }
    return best
  }

  private fun shapeOf(outline: MatOfPoint, width: Int, height: Int): Shape? {
    val smallest = SMALLEST_AREA * width * height
    // The box around it is quick to work out, and rules out nearly everything.
    val box = Imgproc.boundingRect(outline)
    if (box.area() < smallest) return null

    val points = outline.toArray()
    val order = MatOfInt()
    Imgproc.convexHull(outline, order)
    val hull = MatOfPoint2f(*order.using { it.toArray() }.map { points[it] }.toTypedArray())
    return hull.using {
      val area = Imgproc.contourArea(hull)
      if (area < smallest) return null
      val corners = fourCorners(hull) ?: return null
      val covered = MatOfPoint2f(*corners.toTypedArray()).using { Imgproc.contourArea(it) }
      val sharpest = sharpestCorner(corners)
      if (covered < smallest || sharpest > SHARPEST_CORNER) return null
      // A shape held by the frame itself on most sides is the table, not a page.
      if (corners.count { it.isAtEdge(width, height) } >= 3) return null
      val fit = min(area, covered) / max(area, covered)
      Shape(corners, covered * fit * (1 - sharpest / 2))
    }
  }

  private fun fourCorners(hull: MatOfPoint2f): List<Point>? {
    val around = Imgproc.arcLength(hull, true)
    for (tolerance in listOf(0.02, 0.04, 0.06)) {
      val corners = MatOfPoint2f().using {
        Imgproc.approxPolyDP(hull, it, tolerance * around, true)
        it.toList()
      }
      if (corners.size == 4) return corners
      if (corners.size < 4) return null
    }
    return null
  }

  private fun sharpestCorner(corners: List<Point>) = corners.indices.maxOf { index ->
    val corner = corners[index]
    val before = corners[(index + 3) % 4]
    val after = corners[(index + 1) % 4]
    val (ax, ay) = before.x - corner.x to before.y - corner.y
    val (bx, by) = after.x - corner.x to after.y - corner.y
    abs(ax * bx + ay * by) / (hypot(ax, ay) * hypot(bx, by) + 1e-6)
  }

  private fun Point.isAtEdge(width: Int, height: Int) =
    x <= 2 || y <= 2 || x >= width - 3 || y >= height - 3

  private fun clockwise(corners: List<Point>): List<Point> {
    val centerX = corners.sumOf { it.x } / corners.size
    val centerY = corners.sumOf { it.y } / corners.size
    val ring = corners.sortedBy { atan2(it.y - centerY, it.x - centerX) }
    val first = ring.indices.minBy { ring[it].x + ring[it].y }
    return ring.drop(first) + ring.take(first)
  }
}

/** Frees the picture's memory afterwards. Java would not know how large it is. */
inline fun <M : Mat, T> M.using(block: (M) -> T): T =
  try {
    block(this)
  } finally {
    release()
  }

/** Makes the next picture from this one, and frees this one unless it is passed on. */
inline fun Mat.then(block: (Mat) -> Mat): Mat {
  var next: Mat? = null
  try {
    next = block(this)
    return next
  } finally {
    if (next !== this) release()
  }
}

inline fun List<Point>.toCorners(point: (x: Double, y: Double) -> PagePoint) =
  PageCorners(
    topLeft = point(this[0].x, this[0].y),
    topRight = point(this[1].x, this[1].y),
    bottomRight = point(this[2].x, this[2].y),
    bottomLeft = point(this[3].x, this[3].y),
  )
