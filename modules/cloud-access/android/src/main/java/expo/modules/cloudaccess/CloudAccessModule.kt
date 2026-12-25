package expo.modules.cloudaccess

import android.accounts.Account
import android.app.Activity
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.ClearTokenRequest
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Scope
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val ASK_CODE = 4710

/** Only the app's own hidden folder. It never sees anything else in someone's Drive. */
private val driveScopes = listOf(Scope("https://www.googleapis.com/auth/drive.appdata"))

class CloudAccessModule : Module() {
  private var asking: Promise? = null

  override fun definition() = ModuleDefinition {
    Name("CloudAccess")

    AsyncFunction("askForDrive") { promise: Promise ->
      val activity = appContext.throwingActivity
      finishAsking { it.resolve(null) }
      asking = promise
      val request = AuthorizationRequest.builder()
        .setRequestedScopes(driveScopes)
        .setPrompt(AuthorizationRequest.Prompt.SELECT_ACCOUNT)
        .build()
      Identity.getAuthorizationClient(activity).authorize(request)
        .addOnSuccessListener { result ->
          val question = result.pendingIntent
          if (question == null) {
            finishAsking { it.resolve(result.accessToken) }
          } else {
            try {
              activity.startIntentSenderForResult(question.intentSender, ASK_CODE, null, 0, 0, 0)
            } catch (error: Exception) {
              finishAsking { it.fail(error) }
            }
          }
        }
        .addOnFailureListener { error -> finishAsking { it.fail(error) } }
    }

    OnActivityResult { activity, (requestCode, resultCode, data) ->
      if (requestCode != ASK_CODE) return@OnActivityResult
      finishAsking { promise ->
        try {
          val result = Identity.getAuthorizationClient(activity).getAuthorizationResultFromIntent(data)
          promise.resolve(result.accessToken)
        } catch (error: ApiException) {
          val closed = error.statusCode == CommonStatusCodes.CANCELED ||
            (resultCode == Activity.RESULT_CANCELED && data == null)
          if (closed) promise.resolve(null) else promise.fail(error)
        }
      }
    }

    AsyncFunction("getDriveToken") { email: String, promise: Promise ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      val request = AuthorizationRequest.builder()
        .setRequestedScopes(driveScopes)
        .setAccount(Account(email, "com.google"))
        .build()
      Identity.getAuthorizationClient(context).authorize(request)
        .addOnSuccessListener { promise.resolve(if (it.hasResolution()) null else it.accessToken) }
        .addOnFailureListener { promise.fail(it) }
    }

    AsyncFunction("forgetDriveToken") { token: String, promise: Promise ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      Identity.getAuthorizationClient(context)
        .clearToken(ClearTokenRequest.builder().setToken(token).build())
        .addOnSuccessListener { promise.resolve(null) }
        .addOnFailureListener { promise.fail(it) }
    }
  }

  private fun finishAsking(answer: (Promise) -> Unit) {
    val promise = asking ?: return
    asking = null
    answer(promise)
  }
}

private fun Promise.fail(error: Exception) {
  val code = when ((error as? ApiException)?.statusCode) {
    CommonStatusCodes.NETWORK_ERROR, CommonStatusCodes.TIMEOUT -> "ERR_OFFLINE"
    // The app's ID and signing key are not registered in the Google Cloud console.
    CommonStatusCodes.DEVELOPER_ERROR -> "ERR_NOT_SET_UP"
    else -> "ERR_GOOGLE"
  }
  reject(code, error.message, error)
}
