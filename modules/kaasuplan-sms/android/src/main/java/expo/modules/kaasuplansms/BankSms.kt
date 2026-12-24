package expo.modules.kaasuplansms

/**
 * Is this SMS a bank payment worth a notification? (lesson 40, phase B)
 *
 * This is only the GATE. The real reading happens in JavaScript
 * (src/features/sms/smsParser.ts), which is tested against real messages. The
 * rules below mirror its skip rules (OTP, failed, statement) so the phone does
 * not buzz for messages the parser would throw away. Change both together.
 */
object BankSms {
  /**
   * Registered business senders in India look like "VM-INDBNK-S" or "AX-KOTAKB":
   * two letters, a dash, the bank's header, an optional "-S"/"-T". Personal numbers
   * never match, so a friend's message that mentions "Rs." is never read.
   */
  private val SENDER = Regex("^[A-Za-z]{2}-[A-Za-z0-9]{3,9}(-[A-Za-z])?$")
  private val AMOUNT = Regex("(?i)(?:rs\\.?|inr|₹)\\s*([\\d,]+(?:\\.\\d{1,2})?)")
  private val DEBIT = Regex("(?i)\\b(?:sent|debited|spent|paid|withdrawn|purchase|txn of|transferred)\\b")
  private val CREDIT = Regex("(?i)\\b(?:credited|received|deposited|refunded)\\b")
  private val OTP = Regex("(?i)\\b(?:otp|one[- ]time password|verification code)\\b")
  private val FAILED = Regex("(?i)\\b(?:failed|declined|unsuccessful|could not be processed)\\b")
  private val STATEMENT = Regex(
    "(?i)statement (?:is |has been )?generated|clear your dues|min(?:imum)?\\.? (?:amount )?due|total (?:amount )?due|due (?:date|by|on)",
  )

  fun isBankSender(sender: String): Boolean = SENDER.matches(sender.trim())

  fun looksLikePayment(sender: String, body: String): Boolean =
    isBankSender(sender) &&
      AMOUNT.containsMatchIn(body) &&
      (DEBIT.containsMatchIn(body) || CREDIT.containsMatchIn(body)) &&
      !OTP.containsMatchIn(body) &&
      !FAILED.containsMatchIn(body) &&
      !STATEMENT.containsMatchIn(body)

  /** "40598.00" from "Sent Rs.40598.00 ...": the first amount, like the JS parser. */
  fun amount(body: String): String? = AMOUNT.find(body)?.groupValues?.get(1)

  /** Money in when a credit word comes before any debit word. */
  fun isCredit(body: String): Boolean {
    val credit = CREDIT.find(body)?.range?.first ?: return false
    val debit = DEBIT.find(body)?.range?.first ?: return true
    return credit < debit
  }

  /**
   * One id per message, the same whether it came from the receiver or from the
   * inbox catch-up, so the two never queue it twice. Bank SMS carry a reference
   * number or a balance, so two different payments do not share a body.
   */
  fun idFor(sender: String, body: String): String =
    "${sender.trim().uppercase()}:${body.trim().hashCode()}"
}
