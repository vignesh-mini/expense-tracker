/**
 * Bank SMS → a structured transaction (lesson 40), PURE: tested against real
 * messages in __tests__/smsParser.test.ts. No Redux, no Firebase, no native
 * code: phase B's SMS reader will hand its text to this same function.
 *
 * Indian bank SMS are templated (TRAI makes banks register them), so a few
 * patterns cover most of them:
 *
 *   amount     "Rs.40598.00", "Rs. 432.76", "INR 1,200", "₹99"
 *   direction  "Sent / debited / spent / withdrawn" = out, "credited / received" = in
 *   account    "A/c *1823", "A/c X0023", "Card xxXX9909": only the LAST digits
 *   merchant   "to CRED Club on", "to Jio.RRN", "at Balasubramanian Auto D, Kanchi on your", "by DIVYA N. RRN"
 *   date       "on 14-12-26", "2026-12-22", "22-Dec-26"
 *   reference  "RRN 634845821408", "UPI Ref 670114669300": unique per payment, so it stops duplicates
 *
 * The parser is careful in one direction: anything it is not sure is a
 * completed transaction (an OTP, a statement, a failed payment, an offer) is
 * SKIPPED with a reason, never guessed. A missed SMS can be added by hand; a
 * wrong one silently corrupts the month.
 */

/** What the money did, which decides the kind of entry (see smsDraft.ts). */
export type SmsType =
  | 'expense' // money out to a merchant or a person
  | 'income' // money in
  | 'refund' // money back from a merchant
  | 'cardBill' // a bank account paying a credit card (CRED, BillDesk...): a TRANSFER, not spending
  | 'cardPayment' // a credit card saying its bill payment arrived: the other half of cardBill
  | 'atm'; // cash taken out: a transfer from the bank to Cash

export interface ParsedSms {
  type: SmsType;
  amount: number;
  /** "YYYY-MM-DD", or null when the SMS has no date */
  date: string | null;
  /** the account's or card's last digits as printed ("1823", "0023", "9909") */
  digits: string | null;
  /** the SMS is about a credit card */
  isCard: boolean;
  /** a readable name: "CRED Club", "Jio", "DIVYA N" */
  merchant: string | null;
  /** a UPI id when that is all the SMS names ("mpsd19-1@okaxis") */
  upiId: string | null;
  /** RRN / UPI reference, unique per payment */
  ref: string | null;
  /** "Avl Bal" after this payment, when the bank prints it */
  balance: number | null;
  /** a category the BANK hinted at ("Tank's full!" = fuel), before any guessing from the merchant */
  categoryHint: 'petrol' | null;
}

export type SkipReason = 'otp' | 'statement' | 'failed' | 'notTransaction';

export type SmsParse = { ok: true; sms: ParsedSms } | { ok: false; reason: SkipReason };

const AMOUNT = /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i;
const DEBIT = /\b(?:sent|debited|spent|paid|withdrawn|purchase|txn of|transferred)\b/i;
const CREDIT = /\b(?:credited|received|deposited|refunded)\b/i;
const OTP = /\b(?:otp|one[- ]time password|verification code)\b/i;
const STATEMENT =
  /statement (?:is |has been )?generated|clear your dues|min(?:imum)?\.? (?:amount )?due|total (?:amount )?due|due (?:date|by|on)/i;
const FAILED = /\b(?:failed|declined|unsuccessful|could not be processed)\b/i;
const CARD_BILL = /\bcred\b|billdesk|\bbbps\b|credit card (?:bill|payment)|card bill/i;
const CARD_PAYMENT =
  /payment (?:of .{0,30})?(?:is |has been )?received|received (?:a )?payment|towards your (?:\w+ )?credit card/i;
const ATM = /\batm\b|cash withdrawal|withdrawn/i;
const REFUND = /\b(?:refund(?:ed)?|reversal|reversed)\b/i;
const FUEL_HINT = /tank'?s full|\bfuel\b|\bpetrol\b|\bdiesel\b/i;

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const money = (raw: string) => Number(raw.replace(/,/g, ''));
const pad = (n: number) => String(n).padStart(2, '0');
const fullYear = (raw: string) => (raw.length === 2 ? 2000 + Number(raw) : Number(raw));

/** "14-12-26", "14/12/2026", "2026-12-22", "22-Dec-26", "22 Dec 2026"; the first one found. */
export function findDate(text: string): string | null {
  const iso = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = text.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{2}|\d{4})\b/);
  if (dmy) return valid(fullYear(dmy[3]), Number(dmy[2]), Number(dmy[1]));
  const named = text.match(/\b(\d{1,2})[- ]([a-z]{3})[a-z]*[- ,]+(\d{2}|\d{4})\b/i);
  if (named) {
    const month = MONTHS.indexOf(named[2].toLowerCase()) + 1;
    if (month > 0) return valid(fullYear(named[3]), month, Number(named[1]));
  }
  return null;
}

function valid(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** The last digits of the account or card: "A/c *1823", "A/c X0023", "Card xxXX9909", "ending 4421". */
function findDigits(text: string): string | null {
  const match =
    text.match(/\b(?:a\/c|acct|account|card)(?:\s*no\.?)?\s*(?:ending\s*(?:with|in)?\s*)?[x*•.\s]*(\d{3,6})\b/i) ??
    text.match(/\bx{2,}[x\d]*?(\d{4})\b/i) ??
    text.match(/\bending\s*(?:with|in)?\s*(\d{4})\b/i);
  return match ? match[1].slice(-4) : null;
}

/** Cuts a merchant name at the first piece of bank boilerplate that follows it. */
function tidy(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/[\s.,;:-]+$/, '')
    .trim();
}

const STOP = String.raw`(?=\s+on\s+(?:your|\d)|\.?\s*(?:rrn|upi|ref|avl|available|not you|info)\b|\s*\(|\.\s|$)`;

function findMerchant(text: string, debit: boolean): string | null {
  const patterns = debit
    ? [
        new RegExp(String.raw`\b(?:spent|purchase[d]?|txn)\b.*?\bat\s+(.+?)${STOP}`, 'i'),
        new RegExp(String.raw`\bto\s+(?!your\b)(.+?)${STOP}`, 'i'),
        new RegExp(String.raw`\bat\s+(.+?)${STOP}`, 'i'),
      ]
    : [
        new RegExp(String.raw`\bby\s+(?!your\b)(.+?)${STOP}`, 'i'),
        new RegExp(String.raw`\bfrom\s+(?!your\b|a\/c\b)(.+?)${STOP}`, 'i'),
      ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const name = tidy(match[1]);
      // "to A/c *1823" or a bare date is not a merchant.
      if (name && !/^(?:a\/c|ac|account)\b/i.test(name) && !/^\d/.test(name)) return name;
    }
  }
  return null;
}

export function parseSms(raw: string): SmsParse {
  const text = raw.replace(/\s+/g, ' ').trim();
  if (OTP.test(text)) return { ok: false, reason: 'otp' };
  if (FAILED.test(text)) return { ok: false, reason: 'failed' };

  const amountMatch = text.match(AMOUNT);
  const debitAt = text.search(DEBIT);
  const creditAt = text.search(CREDIT);
  // A statement is checked AFTER the amount is known but before direction: it mentions amounts too.
  if (STATEMENT.test(text) && !(debitAt >= 0 && CARD_BILL.test(text))) return { ok: false, reason: 'statement' };
  if (!amountMatch || (debitAt < 0 && creditAt < 0)) return { ok: false, reason: 'notTransaction' };

  // Whichever word comes FIRST decides: "credited ... debited from" style messages are rare, and
  // "Sent ... Avl Bal" or "credited with ... available balance" put the verb at the start.
  const debit = creditAt < 0 || (debitAt >= 0 && debitAt < creditAt);
  const isCard = /credit card|\bcard\b/i.test(text);
  const merchant = findMerchant(text, debit);
  const upi = (merchant ?? '').match(/^[\w.-]+@[\w.-]+$/) ? merchant : null;

  let type: SmsType;
  if (debit) {
    if (CARD_BILL.test(merchant ?? '') || (!isCard && CARD_BILL.test(text))) type = 'cardBill';
    else if (ATM.test(text) && !/\bspent\b/i.test(text)) type = 'atm';
    else type = 'expense';
  } else if (isCard && CARD_PAYMENT.test(text)) type = 'cardPayment';
  else if (REFUND.test(text)) type = 'refund';
  else type = 'income';

  const ref = text.match(
    /\b(?:rrn|upi ref(?:erence)?(?: no\.?)?|ref(?:erence)? no\.?|txn id|utr)[:\s.#-]*([a-z0-9]{6,})/i,
  );
  const balance = text.match(/\b(?:avl\.?\s*bal(?:ance)?|available balance|bal)\b[^\d]{0,12}([\d,]+(?:\.\d{1,2})?)/i);

  return {
    ok: true,
    sms: {
      type,
      amount: money(amountMatch[1]),
      date: findDate(text),
      digits: findDigits(text),
      isCard,
      merchant: upi ? null : merchant,
      upiId: upi,
      ref: ref ? ref[1] : null,
      balance: balance ? money(balance[1]) : null,
      categoryHint: debit && FUEL_HINT.test(text) ? 'petrol' : null,
    },
  };
}

/**
 * Several SMS pasted at once. Messages copied from the Messages app arrive
 * separated by blank lines; a single paste with none is one message.
 */
export function splitMessages(pasted: string): string[] {
  return pasted
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);
}
