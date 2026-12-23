package com.margelo.nitro.pagescanner

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin
import org.opencv.core.Mat
import org.opencv.core.MatOfInt
import org.opencv.core.MatOfPoint
import org.opencv.core.MatOfPoint2f
import org.opencv.core.Point
import org.opencv.core.Size
import org.opencv.imgproc.Imgproc

/**
 * Finds the page in a grey picture. Four-sided shapes are suggested in two ways, and `Paper` decides
 * which of them looks most like a page. Outlines are exact, but need the whole page in sight.
 * Straight lines also work when a hand or another paper covers part of an edge.
 */
object PageFinder {
  /** Enough detail for a page, and only a few milliseconds of work. */
  private const val LONG_SIDE = 480.0

  /** The corners clockwise from the top left, in the picture's own pixels. */
  fun find(picture: Mat): List<Point>? {
    val scale = min(1.0, LONG_SIDE / max(picture.cols(), picture.rows()))
    val small = Mat()
    return small.using {
      Imgproc.resize(picture, small, Size(), scale, scale, Imgproc.INTER_AREA)
      search(small)?.map {
        Point(
          (it.x / scale).coerceIn(0.0, picture.cols().toDouble()),
          (it.y / scale).coerceIn(0.0, picture.rows().toDouble()),
        )
      }
    }
  }

  private fun search(picture: Mat): List<Point>? {
    Imgproc.GaussianBlur(picture, picture, Size(5.0, 5.0), 0.0)
    // Replaces ink with the paper around it, so that text and tables have no edges.
    square(9).using { Imgproc.morphologyEx(picture, picture, Imgproc.MORPH_CLOSE, it) }

    val mask = Mat()
    val edges = Mat()
    return mask.using {
      edges.using {
        // Faint edges too, such as white paper on a white table.
        Imgproc.Canny(picture, edges, 14.0, 36.0)
        square(5).using { Imgproc.dilate(edges, mask, it) }
        val paper = Paper(picture, mask)

        // Bright paper on a darker table, then clear edges, then faint ones.
        val split = Imgproc.threshold(picture, mask, 0.0, 255.0, Imgproc.THRESH_BINARY + Imgproc.THRESH_OTSU)
        suggestOutlines(mask, paper)
        val clear = max(60.0, split * 0.6)
        Imgproc.Canny(picture, mask, clear * 0.4, clear)
        square(3).using { Imgproc.dilate(mask, mask, it) }
        suggestOutlines(mask, paper)
        square(3).using { Imgproc.dilate(edges, mask, it) }
        suggestOutlines(mask, paper)

        suggestLines(edges, paper)
        paper.best
      }
    }
  }

  private fun square(size: Int) =
    Imgproc.getStructuringElement(Imgproc.MORPH_RECT, Size(size.toDouble(), size.toDouble()))

  private fun suggestOutlines(mask: Mat, paper: Paper) {
    val outlines = mutableListOf<MatOfPoint>()
    Mat().using {
      Imgproc.findContours(mask, outlines, it, Imgproc.RETR_LIST, Imgproc.CHAIN_APPROX_SIMPLE)
    }
    for (outline in outlines) {
      outline.using {
        // Quick to work out, and rules out nearly everything.
        if (paper.isLargeEnough(Imgproc.boundingRect(it).area())) fourCorners(it)?.let(paper::suggest)
      }
    }
  }

  private fun fourCorners(outline: MatOfPoint): List<Point>? {
    val points = outline.toArray()
    val order = MatOfInt()
    Imgproc.convexHull(outline, order)
    return MatOfPoint2f(*order.using { it.toArray() }.map { points[it] }.toTypedArray()).using { hull ->
      val around = Imgproc.arcLength(hull, true)
      for (tolerance in listOf(0.02, 0.04, 0.06)) {
        val corners = MatOfPoint2f().using {
          Imgproc.approxPolyDP(hull, it, tolerance * around, true)
          it.toList()
        }
        if (corners.size == 4) return corners
        if (corners.size < 4) return null
      }
      null
    }
  }

  /** A line at `distance` from the top left, whose normal points towards `angle`. */
  private class Line(val distance: Double, val angle: Double) {
    /** Between 0 and a quarter turn. */
    fun turnTo(other: Line) = abs(angle - other.angle).let { min(it, PI - it) }

    fun isLike(other: Line) =
      (abs(distance - other.distance) < 9 && abs(angle - other.angle) < 0.12) ||
        (abs(distance + other.distance) < 9 && abs(abs(angle - other.angle) - PI) < 0.12)

    fun crosses(other: Line): Point? {
      val across = cos(angle) * sin(other.angle) - sin(angle) * cos(other.angle)
      if (abs(across) < 0.3) return null
      return Point(
        (distance * sin(other.angle) - other.distance * sin(angle)) / across,
        (other.distance * cos(angle) - distance * cos(other.angle)) / across,
      )
    }
  }

  private fun suggestLines(edges: Mat, paper: Paper) {
    val lines = strongestLines(edges)
    // Opposite sides point much the same way, and the sides next to them do not.
    val opposite = lines.indices.flatMap { a ->
      (a + 1 until lines.size).map { b -> lines[a] to lines[b] }
    }.filter { (a, b) -> a.turnTo(b) < 0.6 }

    for (first in opposite.indices) {
      for (second in first + 1 until opposite.size) {
        val (a, b) = opposite[first]
        val (c, d) = opposite[second]
        if (a.turnTo(c) < 0.7 || b.turnTo(d) < 0.7) continue
        paper.suggest(
          listOf(
            a.crosses(c) ?: continue,
            c.crosses(b) ?: continue,
            b.crosses(d) ?: continue,
            d.crosses(a) ?: continue,
          )
        )
      }
    }
  }

  private fun strongestLines(edges: Mat): List<Line> {
    val found = Mat()
    val values = found.using {
      Imgproc.HoughLines(edges, found, 1.0, PI / 180, 55)
      FloatArray(min(found.rows(), 400) * 2).also { if (it.isNotEmpty()) found.get(0, 0, it) }
    }
    val lines = mutableListOf<Line>()
    for (index in values.indices step 2) {
      val line = Line(values[index].toDouble(), values[index + 1].toDouble())
      if (lines.none(line::isLike)) lines.add(line)
      if (lines.size == 14) break
    }
    return lines
  }
}

/** Judges how much a shape looks like a sheet of paper, and keeps the best one. */
private class Paper(picture: Mat, edges: Mat) {
  private val width = picture.cols()
  private val height = picture.rows()

  // Reading single points from a Mat is slow, because each one goes through native code.
  private val brightness = picture.bytes()
  private val isEdge = edges.bytes()

  private var score = 0.0
  var best: List<Point>? = null
    private set

  fun isLargeEnough(area: Double) = area >= SMALLEST_AREA * width * height

  fun suggest(shape: List<Point>) {
    val corners = clockwise(shape)
    // The best a shape can score is its area, so most are ruled out by that alone.
    val area = area(corners)
    if (area <= score || !isLargeEnough(area) || corners.any(::isFarOutside)) return
    val sharpest = sharpestCorner(corners)
    if (sharpest > SHARPEST_CORNER) return
    val inside = inside(corners)
    if (inside.brightness < DARKEST_PAPER || inside.evenness < LEAST_EVEN) return
    val outline = outline(corners, inside.brightness) ?: return
    val next = area * outline.support.pow(8) * (1 - sharpest * 0.4) * (0.5 + 0.5 * inside.evenness) *
      0.8.pow(outline.sidesOnPaper) * cornersFit(corners)
    if (next > score) {
      score = next
      best = corners
    }
  }

  /**
   * `support` is the share of the outline that lies on an edge. `sidesOnPaper` counts the sides with
   * paper on both sides of them, which are lines of text rather than edges.
   */
  private class Outline(val support: Double, val sidesOnPaper: Int)

  /**
   * Nothing when this cannot be a page: a side has no edge to speak of, or the inside is not
   * brighter than what is around it. A hand may cover part of a side.
   */
  private fun outline(corners: List<Point>, paper: Int): Outline? {
    val centerX = corners.sumOf { it.x } / 4
    val centerY = corners.sumOf { it.y } / 4
    var total = 0.0
    var brighter = 0
    var sidesOnPaper = 0
    for (index in 0 until 4) {
      val from = corners[index]
      val to = corners[(index + 1) % 4]
      val length = hypot(to.x - from.x, to.y - from.y)
      if (length < 30) return null
      // Points into the page.
      var inX = -(to.y - from.y) / length
      var inY = (to.x - from.x) / length
      if (inX * (centerX - from.x) + inY * (centerY - from.y) < 0) {
        inX = -inX
        inY = -inY
      }
      var hits = 0
      val differences = ArrayList<Int>(SAMPLES)
      val around = ArrayList<Int>(SAMPLES)
      for (sample in 0 until SAMPLES) {
        val along = 0.03 + 0.94 * (sample + 0.5) / SAMPLES
        val x = from.x + (to.x - from.x) * along
        val y = from.y + (to.y - from.y) * along
        if ((isEdge.at(x, y) ?: 0) > 0) hits += 1
        val inside = brightness.at(x + inX * ASIDE, y + inY * ASIDE)
        val outside = brightness.at(x - inX * ASIDE, y - inY * ASIDE)
        if (inside != null && outside != null) {
          differences.add(inside - outside)
          around.add(outside)
        }
      }
      val share = hits.toDouble() / SAMPLES
      if (share < LEAST_SIDE) return null
      total += share / 4
      if (differences.size <= SAMPLES / 4) continue
      val difference = differences.sorted()[differences.size / 2]
      if (difference >= CONTRAST) brighter += 1
      if (difference < 0 && around.sorted()[around.size / 2] > 0.86 * paper) sidesOnPaper += 1
    }
    // A dark letterhead can make the top and the bottom darker than the table, but not all sides.
    return if (total >= LEAST_OUTLINE && brighter >= 2) Outline(total, sidesOnPaper) else null
  }

  /**
   * At the corner of a page two edges meet, and both end there. Lower for every edge that runs on,
   * because it belongs to something else, such as a mat under the page. Lower too for every side
   * that has no edge just before the corner, because then the page ends earlier.
   */
  private fun cornersFit(corners: List<Point>): Double {
    var fit = 1.0
    for (index in corners.indices) {
      val corner = corners[index]
      for (other in listOf(corners[(index + 1) % 4], corners[(index + 3) % 4])) {
        val length = hypot(other.x - corner.x, other.y - corner.y)
        val x = (other.x - corner.x) / length
        val y = (other.y - corner.y) / length
        val onEdge = { distance: Int -> (isEdge.at(corner.x + x * distance, corner.y + y * distance) ?: 0) > 0 }
        val beyond = 9 until 37 step 3
        if (beyond.count { onEdge(-it) } >= beyond.count() * 0.8) fit *= 0.75
        val before = 5 until max(16, (length / 10).toInt()) step 2
        if (before.count(onEdge) < before.count() * 0.5) fit *= 0.8
      }
    }
    return fit
  }

  /** `evenness` is the share of neighbouring places that look alike. High for paper, low for a room. */
  private class Inside(val brightness: Int, val evenness: Double)

  private fun inside(corners: List<Point>): Inside {
    val places = IntArray(GRID * GRID) { place ->
      val u = (place % GRID + 0.5) / GRID
      val v = (place / GRID + 0.5) / GRID
      val x = (1 - v) * ((1 - u) * corners[0].x + u * corners[1].x) + v * ((1 - u) * corners[3].x + u * corners[2].x)
      val y = (1 - v) * ((1 - u) * corners[0].y + u * corners[1].y) + v * ((1 - u) * corners[3].y + u * corners[2].y)
      brightness.at(x.coerceIn(0.0, width - 1.0), y.coerceIn(0.0, height - 1.0)) ?: 0
    }
    var alike = 0
    var pairs = 0
    for (place in places.indices) {
      for (next in listOfNotNull((place + 1).takeIf { it % GRID != 0 }, (place + GRID).takeIf { it < places.size })) {
        pairs += 1
        if (abs(places[place] - places[next]) < 0.09 * max(1, max(places[place], places[next]))) alike += 1
      }
    }
    return Inside(places.sortedArray()[places.size / 2], alike.toDouble() / pairs)
  }

  private fun isFarOutside(corner: Point) =
    corner.x < -8 || corner.y < -8 || corner.x > width + 7 || corner.y > height + 7

  private fun ByteArray.at(x: Double, y: Double): Int? {
    val column = x.roundToInt()
    val row = y.roundToInt()
    if (column !in 0 until width || row !in 0 until height) return null
    return this[row * width + column].toInt() and 0xff
  }

  private companion object {
    /** Smaller things are more likely to be a card, a label or a window than the page someone means. */
    const val SMALLEST_AREA = 0.07

    /** The cosine of the sharpest corner a page seen from an angle can have. */
    const val SHARPEST_CORNER = 0.5
    const val SAMPLES = 24

    /** How far from an edge the two sides of it are compared, in pixels. */
    const val ASIDE = 7
    const val CONTRAST = 5
    const val LEAST_SIDE = 0.6
    const val LEAST_OUTLINE = 0.7
    const val LEAST_EVEN = 0.62
    const val DARKEST_PAPER = 60
    const val GRID = 12

    fun Mat.bytes() = ByteArray(rows() * cols()).also { get(0, 0, it) }

    fun area(corners: List<Point>) = abs(
      corners.indices.sumOf { index ->
        val next = corners[(index + 1) % 4]
        corners[index].x * next.y - next.x * corners[index].y
      }
    ) / 2

    fun sharpestCorner(corners: List<Point>) = corners.indices.maxOf { index ->
      val corner = corners[index]
      val before = corners[(index + 3) % 4]
      val after = corners[(index + 1) % 4]
      val (ax, ay) = before.x - corner.x to before.y - corner.y
      val (bx, by) = after.x - corner.x to after.y - corner.y
      abs(ax * bx + ay * by) / (hypot(ax, ay) * hypot(bx, by) + 1e-6)
    }

    fun clockwise(corners: List<Point>): List<Point> {
      val centerX = corners.sumOf { it.x } / corners.size
      val centerY = corners.sumOf { it.y } / corners.size
      val ring = corners.sortedBy { atan2(it.y - centerY, it.x - centerX) }
      val first = ring.indices.minBy { ring[it].x + ring[it].y }
      return ring.drop(first) + ring.take(first)
    }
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
