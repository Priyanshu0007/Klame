package expo.modules.pdfpages

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.IOException
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

private const val MAX_HEIGHT = 4096f

class PdfPagesModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PdfPages")

    // Async functions run on a background thread, so rendering never blocks the UI.
    AsyncFunction("getPageCount") { uri: Uri ->
      withRenderer(uri) { it.pageCount }
    }

    AsyncFunction("renderPage") { uri: Uri, index: Int, width: Double, destination: Uri ->
      withRenderer(uri) { renderer ->
        if (index !in 0 until renderer.pageCount) throw PdfUnreadableException(null)
        renderer.openPage(index).use { page ->
          val scale = min(width.toFloat() / page.width, MAX_HEIGHT / page.height)
          val pixelWidth = max(1, (page.width * scale).roundToInt())
          val pixelHeight = max(1, (page.height * scale).roundToInt())
          val bitmap = Bitmap.createBitmap(pixelWidth, pixelHeight, Bitmap.Config.ARGB_8888)
          try {
            bitmap.eraseColor(Color.WHITE)
            page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
            File(requireNotNull(destination.path)).outputStream().use {
              bitmap.compress(Bitmap.CompressFormat.JPEG, 85, it)
            }
          } finally {
            bitmap.recycle()
          }
          mapOf("width" to pixelWidth, "height" to pixelHeight)
        }
      }
    }
  }

  private fun <T> withRenderer(uri: Uri, block: (PdfRenderer) -> T): T {
    try {
      val file = File(requireNotNull(uri.path))
      ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { descriptor ->
        return PdfRenderer(descriptor).use(block)
      }
    } catch (error: SecurityException) {
      throw PdfLockedException(error)
    } catch (error: IOException) {
      throw PdfUnreadableException(error)
    } catch (error: IllegalStateException) {
      throw PdfUnreadableException(error)
    }
  }
}

internal class PdfLockedException(cause: Throwable?) :
  CodedException("ERR_PDF_LOCKED", "The PDF is protected with a password", cause)

internal class PdfUnreadableException(cause: Throwable?) :
  CodedException("ERR_PDF_UNREADABLE", "The PDF could not be read", cause)
