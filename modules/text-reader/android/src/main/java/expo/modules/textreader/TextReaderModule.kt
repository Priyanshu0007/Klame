package expo.modules.textreader

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.IOException
import java.util.concurrent.ExecutionException
import kotlin.math.max

/** Enough for small print on a whole page. Larger pictures could take all the memory there is. */
private const val LARGEST_SIDE = 4096

class TextReaderModule : Module() {
  private var opened: TextRecognizer? = null

  @Synchronized
  private fun recognizer() =
    opened ?: TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).also { opened = it }

  override fun definition() = ModuleDefinition {
    Name("TextReader")

    // Async functions run on a background thread, so reading never blocks the UI.
    AsyncFunction("readLines") { uri: Uri ->
      val picture = openUpright(uri.path ?: throw PictureUnreadableException(null))
      try {
        val text = Tasks.await(recognizer().process(InputImage.fromBitmap(picture, 0)))
        text.textBlocks.flatMap { it.lines }.mapNotNull { line ->
          val box = line.boundingBox ?: return@mapNotNull null
          mapOf(
            "text" to line.text,
            "x" to box.left.toDouble() / picture.width,
            "y" to box.top.toDouble() / picture.height,
            "width" to box.width().toDouble() / picture.width,
            "height" to box.height().toDouble() / picture.height,
            "confidence" to line.confidence.toDouble()
          )
        }
      } catch (error: ExecutionException) {
        throw PictureUnreadableException(error)
      } finally {
        picture.recycle()
      }
    }

    OnDestroy {
      synchronized(this@TextReaderModule) {
        opened?.close()
        opened = null
      }
    }
  }

  private fun openUpright(path: String): Bitmap {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(path, bounds)
    val options = BitmapFactory.Options().apply {
      inSampleSize = 1
      while (max(bounds.outWidth, bounds.outHeight) / inSampleSize > LARGEST_SIDE) inSampleSize *= 2
    }
    val picture = BitmapFactory.decodeFile(path, options) ?: throw PictureUnreadableException(null)
    val degrees = turnOf(path)
    if (degrees == 0f) return picture

    val turn = Matrix().apply { postRotate(degrees) }
    val upright = Bitmap.createBitmap(picture, 0, 0, picture.width, picture.height, turn, true)
    if (upright !== picture) picture.recycle()
    return upright
  }

  /** How far to turn the picture clockwise. Cameras note this instead of turning it themselves. */
  private fun turnOf(path: String): Float {
    val orientation = try {
      ExifInterface(path).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
    } catch (_: IOException) {
      ExifInterface.ORIENTATION_NORMAL
    }
    return when (orientation) {
      ExifInterface.ORIENTATION_ROTATE_90 -> 90f
      ExifInterface.ORIENTATION_ROTATE_180 -> 180f
      ExifInterface.ORIENTATION_ROTATE_270 -> 270f
      else -> 0f
    }
  }
}

internal class PictureUnreadableException(cause: Throwable?) :
  CodedException("ERR_PICTURE_UNREADABLE", "The picture could not be read", cause)
