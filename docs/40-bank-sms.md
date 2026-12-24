# 40. Entries from bank SMS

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

## Phase B: reading SMS on the phone

Phase A proved the parser on real messages. Phase B feeds it from the phone: a bank SMS arrives, a notification says **Money out: ₹432.76** with **Add** and **Ignore**, and Add opens the form prefilled. Still never auto-saved.

### The app's first native module (`modules/kaasuplan-sms`)

No Expo package reads SMS, and the third-party ones are thin wrappers that are often unmaintained. So the app has its own module, written with the **Expo Modules API** (SDK 58) and checked against the source in `node_modules/expo-modules-core` rather than memory:

- `modules/<name>/` is autolinked with no setup (`nativeModulesDir` defaults to `./modules`); `expo-module.config.json` names the Kotlin class; `android/build.gradle` uses the same two plugins every Expo package uses (`com.android.library`, `expo-module-gradle-plugin`).
- The module's own `AndroidManifest.xml` declares the permissions and receivers. Android merges a library's manifest into the app's (expo-notifications declares its receivers the same way), so no config plugin is needed.
- `KaasuplanSmsModule.kt` uses the 1.0 DSL: `Function` (sync), `AsyncFunction` (the inbox read), `Events("onOpenSms")` + `sendEvent`, `OnNewIntent`, `appContext.currentActivity`. The Expo Modules API 2.0 annotations in newer docs need SDK 59.

| File                    | Job                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `SmsReceiver.kt`        | Woken by Android for every SMS (`SMS_RECEIVED`, guarded by `BROADCAST_SMS` so only the system can send it), even with the app closed. Joins multi-part messages, asks `BankSms`, queues, notifies. It gets about ten seconds and no UI, so it does nothing else.                                                                                                   |
| `BankSms.kt`            | The GATE: a registered bank sender (`VM-INDBNK-S`, never a personal number), an amount, a money verb, and not an OTP, failed payment or statement. It mirrors `smsParser.ts`'s skip rules so the phone does not buzz for a statement; the real reading stays in tested JavaScript.                                                                                 |
| `SmsStore.kt`           | The waiting list in SharedPreferences, on the phone only: the switch, the queue, and `seen` ids so an ignored SMS never returns. `commit()`, not `apply()`, because a receiver's process can die right after it returns. A lock, because the receiver and the module can run at once.                                                                              |
| `SmsNotifier.kt`        | The notification on its own `bank-sms` channel (silence it without silencing reminders), the `notification_icon` drawable expo-notifications generates, the launch intent carrying the SMS id, and Ignore as a broadcast that never opens the app. Its words come from JavaScript in the app's language (`configure`).                                             |
| `SmsActionReceiver.kt`  | Ignore: drop from the queue, clear the notification. Not exported.                                                                                                                                                                                                                                                                                                 |
| `KaasuplanSmsModule.kt` | What JS may call: `isSupported`, `isEnabled` / `setEnabled`, `configure`, `pending`, `dismiss`, `catchUp` (reads the inbox since the last look, the first look only 3 days back, for messages the receiver missed: phone off, app force-stopped), `consumeOpenRequest` (cold start from a notification) and the `onOpenSms` event (warm start, via `OnNewIntent`). |

### The JavaScript side

- `services/smsReader.ts` is the only importer. `requireOptionalNativeModule` (from `'expo'`) returns null in Expo Go, on iOS (Apple lets no app read SMS) and in Jest, and the module's `isSupported()` is false in the Play build, so `smsReaderAvailable` is false and the feature is simply not offered. Permissions go through React Native's `PermissionsAndroid.requestMultiple`; "Don't ask again" leads to the phone's Settings.
- `smsInboxSlice` mirrors the phone's queue for rendering; device-local like the language, never in Firestore.
- `useBankSms` (mounted in AppTabs) mirrors the switch, gives the notification its words when the language changes, and every time the app comes to the front catches up; then `planInbox` drops what is not a payment or is already in the ledger (same `smsRef`). A notification tap goes straight to the Add form prefilled (`params.sms` + `params.smsId`); saving calls `dismissSms`, so the SMS leaves the list and its notification clears.
- `smsRows.buildSmsRows` turns pasted AND waiting messages into the same rows (`SmsCard`), so phase A and B look alike. A waiting SMS without a printed date is dated by when the phone received it.
- Home shows **"3 bank SMS to check"** while anything waits: a notification can be swiped away.

### Personal APK vs Play build

`app.config.js` adjusts `app.json` per build: with `KAASUPLAN_SMS=off` (set in `eas.json` → `production.env`) it adds `RECEIVE_SMS` and `READ_SMS` to `blockedPermissions`. The personal APK (`preview`) keeps them. Check either with `npx expo config --type public` (prefix `KAASUPLAN_SMS=off` for the Play one). Because `runtimeVersion` is a fingerprint of the config, a production OTA update must see the same variable: create it once with `npx eas-cli env:create --environment production --name KAASUPLAN_SMS --value off --visibility plaintext`.

Play allows these permissions only for apps approved under its "SMS-based money management" exception, through the Permissions Declaration Form; approval is not guaranteed. That is why the Play build leaves them out unless the app applies and is approved.

### On the phone

- A development build or the preview APK is needed; Expo Go has no such module.
- OnePlus and other phones with aggressive battery savers may delay or drop the receiver: set KaasuPlan's battery use to "Unrestricted". The catch-up on open covers what is missed.
- A new bank format: paste it into `smsParser.test.ts` first, then fix the parser; if the native gate rejected it, `BankSms.kt` too.

## Phase C: learning, card bill pairs, the bank's balance

JavaScript only (no native change, so it can ship as an OTA update). All of it is pure in `smsDraft.ts` / `smsRows.ts` and tested.

### Learning the payee's name

Phase A already took the category you chose last time for a payee. That broke the moment you renamed the entry: "PAYTM*SWIGGY" saved as "Swiggy" no longer matched the next SMS. So an entry saved from an SMS now keeps the raw payee in the OPTIONAL `Transaction.smsPayee`, whatever its title becomes. `learnFromPayee` looks for the newest entry with the same raw payee first: its title is the name YOU chose, and its category comes with it. An entry merely titled like the payee still teaches the category, as before.

### One card bill, two SMS

Paying a card bill through CRED sends two messages: the bank's "Sent Rs.40598 ... to CRED Club" (a `cardBill`: it knows the bank, not the card) and, a day or two later, the card's "Payment of Rs.40598 received" (a `cardPayment`: it knows the card, not the bank). Added separately, they would make two transfers for one payment.

- **Both in the list**: `pairCardSms` pairs each card payment with the closest card bill of the same amount within `PAIR_WINDOW_DAYS` (3). The bill row takes its card from the partner (a CRED SMS never says which card, so with two cards it used to be empty), and the partner says "Same payment as the card bill above; add that one only".
- **One already saved**: `findDuplicate` lets a transfer match within the same 3 days on either side it knows: the same money leaving the same bank, or reaching the same card. The card's SMS arriving after the bill was saved shows "Looks already added".

### The bank's balance ("Avl Bal")

Indian Bank and many others print the balance after the payment, and the parser already read it (`ParsedSms.balance`). `checkBalance` compares it with the app: the balance at the end of the SMS's day (opening + movements up to that date, lesson 15), plus this entry when it is not saved yet. A rupee or more apart, and the card shows "Bank says balance ₹13,905.14; the app will show ₹9,985.00" with **Fix balance**.

Fixing moves the account's opening balance by the difference through the existing `setCurrentBalances` thunk, whose target is TODAY's balance + the difference. Entries stay as they are. The confirm dialog says to add a missing entry instead if that is the cause. Only bank accounts are checked: a card SMS prints the available LIMIT, not a balance. Rows that only "look already added" are not checked, because it is unclear whether the entry is in the balance yet. Two entries on the SMS's day can still make the end-of-day number differ from the bank's mid-day one, which is why it is an offer, never automatic.

## Testing

- `smsParser.test.ts`: the user's seven real messages, OTP / failed / promo skips, card-payment, ATM and refund types, date formats, splitting a paste.
- `smsDraft.test.ts`: account matching (one, none, two banks with the same digits), the CRED transfer to the only card, the fuel hint, the learned category, the UPI note, ATM to Cash, no future dates, duplicates, matching a split friend.
- `SmsImportScreen.test.tsx`: cards, the skipped statement, "Already added", the unlinked digits, and Check & add navigating with the draft.
- `smsForm.test.tsx`: the form opens with the draft, hides quick picks, and saves `smsRef`.
- `smsRows.test.ts`: a dateless SMS takes the day it arrived; skipped rows keep their queue id; `planInbox` drops statements and already-entered SMS.
- `useBankSms.test.tsx`: with `services/smsReader` mocked (the module's one wrapper), the queue is cleaned into the store and a launch from a notification opens the Add form prefilled with its `smsId`.
- The Kotlin is compiled locally with `npx expo prebuild -p android` + `gradlew :kaasuplan-sms:compileDebugKotlin` before an EAS build; the generated `android/` folder is deleted afterwards (CNG), and so is `modules/*/android/build/` (gitignored). Library modules build with the Android Gradle Plugin's default build tools (36.0.0); a machine with only newer ones fails with "Failed to find Build Tools revision 36.0.0", which says nothing about the code. EAS has them; locally, install them or force a newer version in the throwaway `android/build.gradle`. `prebuild` also rewrites `package.json`'s `android`/`ios` scripts: undo that with `git checkout -- package.json`.

- Phase C (`smsDraft.test.ts`, `smsRows.test.ts`, `smsForm.test.tsx`): a renamed payee teaches its name; a title still teaches the category; the card side found within 3 days of a saved bill and not after; the closest pair; the bill row taking the card from its partner; the balance quiet when it agrees (saved or not), the difference counted only up to the SMS day, cards and SMS without a balance skipped; the form saving `smsPayee`.

## Self-test

1. Why is a CRED payment a transfer, and what would the month's spending show if it were an expense?
2. Why does `matchAccount` return nothing when two accounts end in 1823, instead of the first?
3. Why is a same-amount, same-day entry only "Looks already added" while a same `smsRef` is certain?
4. Why does the receiver use `commit()` while most code uses `apply()`?
5. The Play build contains the Kotlin module. Why does the app still not offer the feature there?
6. Why keep `smsPayee` instead of matching the payee against the entry's title?
7. Why does Fix balance move the opening balance rather than add an adjustment entry?
