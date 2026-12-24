package expo.modules.kaasuplansms

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

/**
 * The "₹432.76 spent · Add / Ignore" notification (lesson 40, phase B).
 *
 * Tapping it, or Add, opens the app with the SMS id in the launch intent;
 * the module hands that id to JavaScript (consumeOpenRequest / onOpenSms),
 * which opens the Add form prefilled. Ignore goes to SmsActionReceiver and
 * never opens the app.
 *
 * The words come from JavaScript in the app's language (SmsStore.texts), with
 * English fallbacks for the first SMS before the app has ever opened.
 */
object SmsNotifier {
  const val CHANNEL_ID = "bank-sms"
  const val EXTRA_SMS_ID = "kaasuplanSmsId"
  const val ACTION_IGNORE = "expo.modules.kaasuplansms.IGNORE"
  private const val TAG = "kaasuplan-sms"

  fun show(context: Context, sms: QueuedSms, texts: Map<String, String>) {
    // Android 13+: without the notification permission there is nothing to show; the Home card still lists it.
    if (Build.VERSION.SDK_INT >= 33 &&
      ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    ) {
      return
    }
    ensureChannel(context, texts["channel"] ?: "Bank SMS")

    val amount = "₹" + (BankSms.amount(sms.body) ?: "")
    val template =
      if (BankSms.isCredit(sms.body)) {
        texts["titleCredit"] ?: "Money in: {amount}"
      } else {
        texts["titleDebit"] ?: "Money out: {amount}"
      }
    val title = template.replace("{amount}", amount)
    val code = sms.id.hashCode()

    val open = context.packageManager.getLaunchIntentForPackage(context.packageName)?.apply {
      putExtra(EXTRA_SMS_ID, sms.id)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    } ?: return
    val openIntent =
      PendingIntent.getActivity(context, code, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    val ignore = Intent(context, SmsActionReceiver::class.java).setAction(ACTION_IGNORE).putExtra(EXTRA_SMS_ID, sms.id)
    val ignoreIntent =
      PendingIntent.getBroadcast(context, code, ignore, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    val notification =
      NotificationCompat.Builder(context, CHANNEL_ID)
        .setSmallIcon(smallIcon(context))
        .setColor(0xFF0B8A5F.toInt()) // the app's primary green, like the reminders
        .setContentTitle(title)
        .setContentText(sms.body)
        .setStyle(NotificationCompat.BigTextStyle().bigText(sms.body))
        .setContentIntent(openIntent)
        .setAutoCancel(true)
        .addAction(0, texts["add"] ?: "Add", openIntent)
        .addAction(0, texts["ignore"] ?: "Ignore", ignoreIntent)
        .build()
    try {
      NotificationManagerCompat.from(context).notify(TAG, code, notification)
    } catch (_: SecurityException) {
      // Permission revoked between the check and the call: the queue still has it.
    }
  }

  fun cancel(context: Context, id: String) {
    NotificationManagerCompat.from(context).cancel(TAG, id.hashCode())
  }

  /** Its own channel, so the user can silence bank SMS without silencing budget alerts or reminders. */
  private fun ensureChannel(context: Context, name: String) {
    if (Build.VERSION.SDK_INT < 26) return
    val manager = context.getSystemService(NotificationManager::class.java) ?: return
    manager.createNotificationChannel(NotificationChannel(CHANNEL_ID, name, NotificationManager.IMPORTANCE_DEFAULT))
  }

  /** The white silhouette expo-notifications generates from app.json's "icon"; the launcher icon if missing. */
  private fun smallIcon(context: Context): Int {
    val id = context.resources.getIdentifier("notification_icon", "drawable", context.packageName)
    return if (id != 0) id else context.applicationInfo.icon
  }
}
