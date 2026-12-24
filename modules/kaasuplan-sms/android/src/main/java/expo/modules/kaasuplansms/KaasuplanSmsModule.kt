package expo.modules.kaasuplansms

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.provider.Telephony
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * What JavaScript can ask of the SMS side (lesson 40, phase B). The only caller
 * is src/services/smsReader.ts.
 *
 * Expo Modules API (SDK 58): `Function` runs synchronously and returns a value,
 * `AsyncFunction` returns a Promise (used for the inbox read, which touches a
 * content provider), `Events` + `sendEvent` push to JS, and `OnNewIntent`
 * fires when the running app is opened again from a notification.
 */
class KaasuplanSmsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("React context is not ready")

  override fun definition() = ModuleDefinition {
    Name("KaasuplanSms")

    Events("onOpenSms")

    /**
     * Does THIS build declare the SMS permission? The Play build blocks it in app.config.js but
     * still contains this module, so JavaScript asks here before offering the feature.
     */
    Function("isSupported") {
      @Suppress("DEPRECATION")
      val info = context.packageManager.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS)
      info.requestedPermissions?.contains(Manifest.permission.RECEIVE_SMS) == true
    }

    Function("isEnabled") { SmsStore(context).enabled }

    Function("setEnabled") { enabled: Boolean ->
      val store = SmsStore(context)
      store.enabled = enabled
      // Off means off: nothing stays waiting on the phone.
      if (!enabled) {
        store.clear()
      }
    }

    /** Notification words in the app's language: titleDebit, titleCredit ("{amount}" is replaced), add, ignore, channel. */
    Function("configure") { texts: Map<String, String> ->
      SmsStore(context).texts = texts
    }

    Function("pending") { SmsStore(context).pending().map { it.toMap() } }

    Function("dismiss") { id: String ->
      SmsStore(context).remove(id)
      SmsNotifier.cancel(context, id)
    }

    /**
     * Reads the SMS inbox for bank payments that arrived since the last look and
     * queues them (no notification: the app is open). The first look goes back
     * CATCH_UP_FIRST_DAYS only, so turning the feature on does not flood the list
     * with months of history. Needs READ_SMS; without it, nothing is read.
     */
    AsyncFunction("catchUp") {
      val store = SmsStore(context)
      if (!store.enabled) return@AsyncFunction 0
      val now = System.currentTimeMillis()
      val since = store.lastCatchUp.takeIf { it > 0 } ?: (now - CATCH_UP_FIRST_DAYS * DAY_MS)
      var added = 0
      try {
        context.contentResolver
          .query(
            Telephony.Sms.Inbox.CONTENT_URI,
            arrayOf(Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE),
            "${Telephony.Sms.DATE} > ?",
            arrayOf(since.toString()),
            "${Telephony.Sms.DATE} ASC",
          )
          ?.use { cursor ->
            while (cursor.moveToNext()) {
              val sender = cursor.getString(0) ?: continue
              val body = cursor.getString(1) ?: continue
              if (!BankSms.looksLikePayment(sender, body)) continue
              if (store.add(QueuedSms(BankSms.idFor(sender, body), sender, body, cursor.getLong(2)))) added++
            }
          }
        store.lastCatchUp = now
      } catch (_: SecurityException) {
        // READ_SMS not granted (or revoked): the receiver still works for new messages.
      }
      added
    }

    /** The SMS id the app was LAUNCHED with from a notification, once; null otherwise. */
    Function("consumeOpenRequest") {
      val intent = appContext.currentActivity?.intent
      val id = intent?.getStringExtra(SmsNotifier.EXTRA_SMS_ID)
      intent?.removeExtra(SmsNotifier.EXTRA_SMS_ID)
      id
    }

    // The app was already running and the user tapped a notification: tell JavaScript directly.
    OnNewIntent { intent ->
      val id = intent.getStringExtra(SmsNotifier.EXTRA_SMS_ID) ?: return@OnNewIntent
      intent.removeExtra(SmsNotifier.EXTRA_SMS_ID)
      sendEvent("onOpenSms", mapOf("id" to id))
    }
  }

  companion object {
    private const val CATCH_UP_FIRST_DAYS = 3L
    private const val DAY_MS = 24L * 60 * 60 * 1000
  }
}
