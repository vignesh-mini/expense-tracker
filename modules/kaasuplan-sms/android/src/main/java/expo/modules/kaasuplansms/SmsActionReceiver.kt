package expo.modules.kaasuplansms

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** The notification's Ignore button: drop the SMS from the queue and clear the notification. */
class SmsActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != SmsNotifier.ACTION_IGNORE) return
    val id = intent.getStringExtra(SmsNotifier.EXTRA_SMS_ID) ?: return
    SmsStore(context).remove(id)
    SmsNotifier.cancel(context, id)
  }
}
