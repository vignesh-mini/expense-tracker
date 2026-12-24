package expo.modules.kaasuplansms

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

/** One bank SMS waiting for the user: added to the ledger, or ignored. */
data class QueuedSms(val id: String, val sender: String, val body: String, val receivedAt: Long) {
  /** What JavaScript receives. Numbers cross as Double: JS has no 64-bit integers. */
  fun toMap(): Map<String, Any> =
    mapOf("id" to id, "sender" to sender, "body" to body, "receivedAt" to receivedAt.toDouble())

  fun toJson(): JSONObject =
    JSONObject().put("id", id).put("sender", sender).put("body", body).put("receivedAt", receivedAt)

  companion object {
    fun fromJson(json: JSONObject) =
      QueuedSms(json.getString("id"), json.getString("sender"), json.getString("body"), json.getLong("receivedAt"))
  }
}

/**
 * The waiting list, on the phone only (SharedPreferences, never Firestore).
 *
 * The receiver runs while the app is CLOSED, so the list cannot live in Redux:
 * it lives here, and JavaScript reads it when the app opens. Three things are kept:
 *   - `enabled`: the user's switch; the receiver does nothing while it is off
 *   - the queue: messages waiting to be added or ignored
 *   - `seen`: every id ever queued (the last 500), so a message that was ignored
 *     never comes back through the inbox catch-up
 *
 * Writes use commit(), not apply(): a receiver's process may be killed right after
 * onReceive returns, and apply() writes in the background.
 */
class SmsStore(context: Context) {
  private val prefs: SharedPreferences = context.getSharedPreferences("kaasuplan_sms", Context.MODE_PRIVATE)

  var enabled: Boolean
    get() = prefs.getBoolean("enabled", false)
    set(value) {
      prefs.edit().putBoolean("enabled", value).commit()
    }

  /** When the inbox was last read (ms since epoch); 0 = never. */
  var lastCatchUp: Long
    get() = prefs.getLong("lastCatchUp", 0L)
    set(value) {
      prefs.edit().putLong("lastCatchUp", value).commit()
    }

  /** The notification's words in the app's language, handed over by JavaScript (configure()). */
  var texts: Map<String, String>
    get() {
      val json = JSONObject(prefs.getString("texts", "{}") ?: "{}")
      return json.keys().asSequence().associateWith { json.getString(it) }
    }
    set(value) {
      prefs.edit().putString("texts", JSONObject(value).toString()).commit()
    }

  fun pending(): List<QueuedSms> = synchronized(LOCK) { readQueue() }

  /** Queues a message unless it was ever queued before. Returns true when it is new. */
  fun add(sms: QueuedSms): Boolean {
    synchronized(LOCK) {
      val seen = readSeen()
      if (sms.id in seen) return false
      val queue = readQueue() + sms
      seen.add(sms.id)
      prefs
        .edit()
        .putString("queue", JSONArray(queue.takeLast(MAX_QUEUE).map { it.toJson() }).toString())
        .putString("seen", JSONArray(seen.toList().takeLast(MAX_SEEN)).toString())
        .commit()
      return true
    }
  }

  fun remove(id: String) {
    synchronized(LOCK) {
      val queue = readQueue().filter { it.id != id }
      prefs.edit().putString("queue", JSONArray(queue.map { it.toJson() }).toString()).commit()
    }
  }

  fun clear() {
    synchronized(LOCK) {
      prefs.edit().remove("queue").commit()
    }
  }

  private fun readQueue(): List<QueuedSms> {
    val array = JSONArray(prefs.getString("queue", "[]") ?: "[]")
    return (0 until array.length()).map { QueuedSms.fromJson(array.getJSONObject(it)) }
  }

  private fun readSeen(): LinkedHashSet<String> {
    val array = JSONArray(prefs.getString("seen", "[]") ?: "[]")
    return (0 until array.length()).mapTo(LinkedHashSet<String>()) { array.getString(it) }
  }

  companion object {
    /** The receiver and the module can run at the same moment on different threads. */
    private val LOCK = Any()
    private const val MAX_QUEUE = 100
    private const val MAX_SEEN = 500
  }
}
