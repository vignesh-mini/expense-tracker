package expo.modules.kaasuplansms

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony

/**
 * Wakes up for every incoming SMS, even with the app closed (lesson 40, phase B).
 *
 * It does as little as possible, because Android gives a receiver about ten
 * seconds and no UI: is the switch on, is it a bank payment, queue it, notify.
 * Reading the message properly is JavaScript's job when the user opens it.
 */
class SmsReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
    val store = SmsStore(context)
    if (!store.enabled) return
    val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent) ?: return

    // A long SMS arrives in parts; the parts from one sender are one message.
    messages
      .groupBy { it.originatingAddress ?: "" }
      .forEach { (sender, parts) ->
        val body = parts.joinToString("") { it.messageBody ?: "" }
        if (!BankSms.looksLikePayment(sender, body)) return@forEach
        val sms = QueuedSms(BankSms.idFor(sender, body), sender, body, parts.first().timestampMillis)
        if (store.add(sms)) SmsNotifier.show(context, sms, store.texts)
      }
  }
}
