# 40. Entries from bank SMS (phase A: paste)

Every card swipe and UPI payment already produces a text message. With several accounts and credit cards, that SMS is the most complete record of the month, and retyping it is the slowest part of tracking. This lesson turns a bank SMS into an entry that is ready to check.

The plan has three phases:

| Phase | What                                                                                                                        | Runs in               |
| ----- | --------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| **A** | The parser, account matching, the prefilled form, and **Settings › Add from bank SMS** (paste)                              | Expo Go (this lesson) |
| B     | A small Kotlin Expo module: a receiver for new SMS, a notification with **Add / Ignore**, catch-up on open, a Home card     | A development build   |
| C     | Learning payees, joining the two SMS of a card bill, matching auto-debits to recurring rules, checking the bank's "Avl Bal" | Expo Go               |

Phase A first, on purpose: if the parser cannot read the user's real messages, native work is wasted. The tests are the user's own SMS from Kotak, Indian Bank and BOBCARD.

## Never auto-save

The user's first sample proves why every entry is checked before saving: _"Sent Rs.40598.00 from Kotak Bank A/c X0023 to CRED Club"_. As a plain expense it would count ₹40,598 of spending that was already counted, purchase by purchase, when it went on the card. It is a **transfer** from the bank to the card. Statements ("Clear your dues before 2027-01-04"), OTPs and failed payments mention amounts too. So the app reads, suggests and fills the form, and the user saves.

## The parser (`sms/smsParser.ts`, pure)

Indian bank SMS are templated (banks register them under TRAI's DLT rules), so a handful of patterns cover them:

| Field     | Examples                                                                                  |
| --------- | ----------------------------------------------------------------------------------------- |
| amount    | `Rs.40598.00`, `Rs. 432.76`, `INR 1,200`, `₹99` (the FIRST one; "Avl Bal" comes later)    |
| direction | sent / debited / spent / withdrawn = out; credited / received = in; the earlier word wins |
| account   | `A/c *1823`, `A/c X0023`, `Card xxXX9909`: only the last digits                           |
| merchant  | `to CRED Club on`, `to Jio.RRN`, `at … on your`, `by DIVYA N. RRN`                        |
| date      | `14-12-26`, `2026-12-22`, `22-Dec-26`, or none (BOBCARD prints none)                      |
| reference | `RRN 634845821408`, `UPI Ref 670114669300`                                                |

It returns `{ ok: true, sms }` or `{ ok: false, reason }`. Skipping is deliberate and explained (`otp`, `statement`, `failed`, `notTransaction`): a missed SMS can be added by hand; a wrong one silently corrupts the month. A bare UPI id (`mpsd19-1@okaxis`) is kept apart from merchant names so the form's title stays empty for the user to name.

The type decides the kind of entry: `cardBill` (CRED, BillDesk, "credit card payment") and `atm` are transfers, `cardPayment` is the card's own "payment received", `refund` and `income` are money in, `expense` is the rest.

## From SMS to form (`sms/smsDraft.ts`, pure)

- **Account by last digits.** Accounts gained an optional `lastDigits` ("Last digits in bank SMS" on the account form, not shown for cash). `matchAccount` returns the ONE account that matches, preferring a card when the SMS is about a card. None or several leave the field empty; guessing between two banks ending 1823 would file money in the wrong place.
- **Category: what you chose last time wins.** If you once filed "Jio" under Bills, every Jio SMS opens as Bills. Then the bank's own hint ("Tank's full!" is fuel, which also stops "Balasubramanian **Auto** D" from looking like an auto-rickshaw). Then the keyword guesser from lesson 14, which gained `jio`, `airtel` and `bsnl`.
- **Transfers.** A card bill goes from the matched bank to the card; with exactly one card it can only be that one, otherwise the user picks. An ATM withdrawal goes into the Cash account.
- **Date.** The SMS's date, else the day it arrived, and never in the future.
- **Note.** The UPI id and the bank reference, so the entry can be traced back to its SMS.

## Duplicates

The entry stores the bank reference as `smsRef` (optional, like `split`). `findDuplicate` is certain when a saved entry has the same reference, and only suspicious when one has the same kind, amount, day and account: two ₹20 teas on one day are real, so that case says "Looks already added" and offers **Add anyway** instead of hiding the SMS.

## Split friends paying back

Money in from someone you split a bill with is probably their pay-back. Banks print names their own way ("DIVYA N" for Divya), so `matchPerson` compares the first word, and only offers someone who still owes you. The card then shows **Divya paid back**, which opens Settle up (lesson 38) with the SMS's amount, account, date and reference.

## The screen

`SmsImportScreen` derives everything from the pasted text and the store: one card per message (or a muted "skipped" line with the reason), the account it will land in or "••4421 is not linked to an account yet" with a **Link** button, and **Check & add**, which opens the ordinary Add form with `params.sms`. After Save the card becomes "Already added" by itself, because the store now holds an entry with that `smsRef`. The pasted text is never saved or sent; the privacy policy says so, and mentions the stored last digits.

Rows carry a top-level `kind: 'skip' | 'entry'`, so TypeScript narrows each one in the render without `!` assertions.

## Testing

- `smsParser.test.ts`: the user's seven real messages, OTP / failed / promo skips, card-payment, ATM and refund types, date formats, splitting a paste.
- `smsDraft.test.ts`: account matching (one, none, two banks with the same digits), the CRED transfer to the only card, the fuel hint, the learned category, the UPI note, ATM to Cash, no future dates, duplicates, matching a split friend.
- `SmsImportScreen.test.tsx`: cards, the skipped statement, "Already added", the unlinked digits, and Check & add navigating with the draft.
- `smsForm.test.tsx`: the form opens with the draft, hides quick picks, and saves `smsRef`.

## Self-test

1. Why is a CRED payment a transfer, and what would the month's spending show if it were an expense?
2. Why does `matchAccount` return nothing when two accounts end in 1823, instead of the first?
3. Why is a same-amount, same-day entry only "Looks already added" while a same `smsRef` is certain?
