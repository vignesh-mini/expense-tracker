# Manual test plan

A walk through every feature. Tick `[x]` as you go.

- **Part A** runs on the emulator (`npm start`, Expo Go).
- **Part B** runs only on the preview APK on a real phone. Those items are marked **[APK]**.
- Each line is: what to do → what you should see.

Before you start:
- The Firestore rules are published (lesson 54 added `holdings`).
- A test account with a verified email.
- For household tests, a second test account.

---

## Part A: local (emulator / Expo Go)

### 1. Sign up, sign in, profile
- [ ] Sign up with a new email → verification mail arrives; Profile shows "Verify your email".
- [ ] Tap the link in the mail, then Profile › Verify → the badge clears.
- [ ] Sign out, then sign in with a wrong password → a clear error, no crash.
- [ ] Sign in with the right password → Home loads, with skeletons first and no flash of ₹0.
- [ ] Profile › change the name → Home greeting changes.
- [ ] Profile › add a photo → the avatar shows on Home and Settings.
- [ ] Settings › privacy link → the policy page opens.

### 2. Language
- [ ] Settings › Language › தமிழ் → every screen you open is in Tamil (Home, Insights, the forms, the new screens: Calendar, Tax, Fuel, Investments).
- [ ] Dates and month names are in Tamil; amounts stay ₹1,234.00.
- [ ] Switch back to English → everything returns.

### 3. App lock (fingerprint on the emulator: Extended controls › Fingerprint)
- [ ] Settings › App lock on → asks for the fingerprint first.
- [ ] Home button, wait more than 30 s, come back → the lock screen shows.
- [ ] Come back within 30 s → no lock.
- [ ] Turn it off → asks for the fingerprint again.

### 4. Accounts
- [ ] Add Cash, a Bank (last digits 1823), a UPI wallet and a Credit card → all four listed; net worth on top.
- [ ] Card: opening "Amount owed" 5000 → shown in red as Owed, net worth goes down.
- [ ] Set today's balances → type what the bank app shows → the balance matches, entries untouched.
- [ ] Edit a bank account › untick "Counts as emergency money" → saved.
- [ ] Delete an account that has entries → the confirm says how many entries use it.

### 5. Card cycles (lesson 41)
- [ ] Edit the card: statement day = a few days ago, due day = 10 days from now, limit 1,00,000.
- [ ] Add a card expense dated before the statement day and one after it.
- [ ] Accounts › tap the card → the card screen shows "Bill to pay" (the first expense only), "This cycle" (the second), and the limit bar.
- [ ] Pay bill → the form opens as a transfer for exactly the bill amount → save → the bill shows Paid.
- [ ] Statement day 35 → error "A day from 1 to 31".

### 6. Entries: expense, income, transfer
- [ ] Add an expense: amount, category, account, date, note → it shows in the list and on Home.
- [ ] Add an income → Income tile goes up.
- [ ] Add a transfer bank → cash → both balances move; spending does not.
- [ ] Edit an entry, press Back without saving → "Discard changes?".
- [ ] Delete an entry → a toast, the entry is gone, totals update.
- [ ] Add two entries with the same name, amount and category → the third time, a "You often add" chip appears; tapping it fills the form.
- [ ] Add multiple (one day, several lines) → all saved at once.
- [ ] Import notes (paste a month of notes) → previewed, then added.

### 7. Quick add on Home (lesson 51)
- [ ] `tea 20 cash` → preview "Expense · ₹20.00 · tea · Food & drinks · Cash · Today" → Save → saved, line clears.
- [ ] `+50000 salary` → income.
- [ ] `lunch 250 nethu` → dated yesterday.
- [ ] `rent 12k 1823` → ₹12,000 from the account ending 1823.
- [ ] `tea at stall` → "Add an amount…", no Save.
- [ ] `movie 600` → Edit → the full form opens filled.

### 8. Categories
- [ ] Settings › Categories › add a custom one → it appears in the picker.
- [ ] Remove a built-in one → gone from the picker; old entries keep it.
- [ ] Restore it → back.

### 9. Expenses list
- [ ] Day / Week / Month switch, arrows to earlier periods.
- [ ] Search by name; filter by paid-from account.
- [ ] Tap an entry → opens for editing.

### 10. Split bills and settle up (lesson 38)
- [ ] Expense ₹3,000 › Split this bill › add Arun and Divya (equal) → only ₹1,000 counts as spending.
- [ ] Settings › Split bills → Arun owes ₹1,000, Divya owes ₹1,000.
- [ ] Settle up Arun → a pay-back entry; his balance becomes 0; income does NOT go up.

### 11. Tags (lesson 49)
- [ ] Tag three entries "Goa trip" (one of them the split dinner) → Settings › Tags & events lists it.
- [ ] Open it → total = your share only, by category, days, entries.
- [ ] On a new entry the "Goa trip" chip is a one-tap suggestion.
- [ ] Add entry from the tag screen → the form opens with the tag.

### 12. Budget and alerts
- [ ] Settings › Budget › monthly cap + a food cap.
- [ ] Spend past 80% of food → warning dialog + bell notification.
- [ ] Spend past 100% → "Over budget".
- [ ] Insights shows the budget lines.

### 13. Home
- [ ] Hero: net balance, In accounts / Card dues; the eye hides all amounts.
- [ ] Safe to spend card shows a per-day amount; the forecast appears from day 7 of the month.
- [ ] Getting started card ticks itself as accounts, entries and budget are added, then goes away.
- [ ] Upcoming card lists rules due within 7 days; Calendar link opens the bill calendar.
- [ ] Bell: budget and unusual-spending alerts are listed; marking read works.
- [ ] Strips appear only when relevant: card bill due within 5 days, likely subscriptions, month review (days 1–7), year review (1–15 Jan), bank SMS waiting.

### 14. Recurring rules and subscriptions (lessons 18, 43)
- [ ] Add a monthly auto rule due today → an entry is created by itself.
- [ ] Add a remind-only rule → Home shows it with an Add button until you enter it.
- [ ] Rule form asks for notification permission.
- [ ] Type "Netflix 649" on the 10th of three consecutive months (back-date them) → Recurring shows "Looks like it repeats".
- [ ] Tap it → the rule form opens filled, starting next month → save → the suggestion disappears.
- [ ] The cross on a suggestion hides it for good.

### 15. Loans (lesson 19)
- [ ] Add a loan I owe with interest and an EMI → balance with interest; EMI rule offered.
- [ ] Record a payment → balance drops; it shows on the loan screen.
- [ ] Net worth on Home includes the loan.

### 16. Goals and sinking funds (lessons 21, 44)
- [ ] Goal "Bike" ₹1,00,000 by a date → per-month pace shown.
- [ ] Add money → a savings entry tagged with the goal; the bar moves.
- [ ] Goal "Car insurance" with a date and **Repeats every year** → Goals shows "Yearly expenses" with "put aside ₹X a month · ₹Y still this month".

### 17. Investments (lesson 54)
- [ ] Add "Nifty index fund", worth ₹10,000, already invested ₹9,000 → +₹1,000 (+11.1%).
- [ ] Add money ₹1,000 → invested ₹10,000, gain ₹0 until the value is updated.
- [ ] Change "Worth now" to ₹11,500 → gain updates, "Value as of" shows today.
- [ ] Home net worth includes the fund's value.
- [ ] An income entry with category Interest shows the Investment picker (a redemption or dividend).
- [ ] A transfer does NOT show the Investment picker.
- [ ] Mark it "Sold or matured" → it moves to the bottom and out of the totals.

### 18. Tax saving (lesson 48)
- [ ] An expense named "ELSS SIP" in Investment → the Tax saving chips appear → pick 80C → save.
- [ ] A food expense does not show Tax saving.
- [ ] Settings › Tax saving → FY shown, 80C filled, days left to 31 March.
- [ ] An untagged "LIC premium" entry shows under "Looks tax-saving" → Tag 80C → it moves into 80C.

### 19. Fuel log (lesson 52)
- [ ] Two petrol entries with odometer and litres (vehicle "Bike") → Settings › Fuel log shows cost per km and km/l.
- [ ] Add a second vehicle "Car" → chips switch between them.
- [ ] A reading lower than the last → "reading skipped" note.

### 20. Bank SMS paste (lesson 40, phases A and C)
- [ ] Set the bank's last digits (1823) first.
- [ ] Settings › Add from bank SMS › paste a real debit SMS → the row shows the account, payee, amount → Check & add → the form is filled → Save.
- [ ] Paste the same SMS again → "Already added".
- [ ] Paste an OTP or statement SMS → skipped with a reason.
- [ ] Rename the saved entry's title, then paste another SMS from the same payee → it opens with YOUR name and category.
- [ ] Paste a CRED bank SMS and the card's "payment received" SMS together → one row, the other says "Same payment as the card bill above".
- [ ] An SMS with "Avl Bal" that disagrees with the app → "Bank says balance…" with Fix balance → confirm → the balance matches.

### 21. Bill calendar (lesson 46)
- [ ] Open from Home › Upcoming › Calendar (or Settings).
- [ ] Rules, loan EMIs, the card bill, the yearly expense and a subscription show as dots on their days.
- [ ] Tap a day → only that day's dues; Show all → the month.
- [ ] "Still to pay" counts unpaid dues only; a salary rule is listed but not counted.
- [ ] Arrows move months; a row opens its rule, loan, card or goal.

### 22. Insights, reviews and reports
- [ ] Insights month and year: cash flow bar, tiles, bar chart (tap a bar), categories (tap one → its entries).
- [ ] "Unusual this month" appears when a category runs well ahead of the last months (needs some history).
- [ ] Review button → Month review (month view) / Year review (year view): change, highlights, categories, arrows.
- [ ] Accounts › Net worth history → line chart, 12 months / All, month rows.
- [ ] Accounts › Emergency fund → months covered, 3 / 6 / 12 target switch, status line; the FD switched off is not counted.
- [ ] Reports → trends; Export CSV → the share sheet opens with a file.

### 23. Household sharing (needs a second account)
- [ ] Settings › Household › invite the second (verified) email.
- [ ] On the second account: Switch ledger → see the first account's data.
- [ ] Add an entry there → it shows on the first account live.
- [ ] Leave → the shared ledger disappears.

### 24. Backup and data tools
- [ ] Settings › Backup › Share → a JSON file (it includes investments).
- [ ] Restore the same file → "X would be replaced", confirm → nothing duplicates.
- [ ] Data tools: delete one group (for example goals) → gone; others stay.

### 25. Offline
- [ ] Airplane mode on, open the app → last data shows from the cache, offline strip shows.
- [ ] Add an entry offline → "Not synced" mark.
- [ ] Airplane mode off → the mark clears.

### 26. Delete account (last, on a throwaway account)
- [ ] Profile › Delete account → re-enter the password → everything is erased and you are signed out.
- [ ] Signing in again fails (the account no longer exists).

---

## Part B: real phone, preview APK only

Build: `npx eas-cli login` (vignesh_128) → `npm run build:preview` → install the APK.

- [ ] **[APK]** Install over the old version: data and sign-in survive.
- [ ] **[APK]** Launcher icon, splash and adaptive icon look right (try a round icon shape).
- [ ] **[APK]** App lock with the real fingerprint, and "Sign out instead".
- [ ] **[APK]** Notifications: allow; the rule reminder arrives at 9:00 on its own channel ("Due reminders").
- [ ] **[APK]** Budget alert as a system notification.
- [ ] **[APK]** Card bill reminder (3 days before and on the due day) and the 1st-of-month review reminder are scheduled.
- [ ] **[APK]** Bank SMS auto-read: Settings › Add from bank SMS › Turn on › allow SMS. Set KaasuPlan battery to **Unrestricted** (OnePlus).
- [ ] **[APK]** Make a small UPI payment → notification "Money out: ₹…" with Add / Ignore.
- [ ] **[APK]** Add → the form opens filled → Save → the notification clears and the SMS leaves the list.
- [ ] **[APK]** Ignore → dismissed without opening the app.
- [ ] **[APK]** Force-stop the app, receive an SMS, open the app → it is caught up into the waiting list, and Home shows "1 bank SMS to check".
- [ ] **[APK]** An OTP SMS → no notification.
- [ ] **[APK]** Settings › Check for updates → "up to date" (OTA works once the build exists).
- [ ] **[APK]** Keyboard: no field hidden behind the keyboard on the long forms (entry, account, holding).
- [ ] **[APK]** Tamil on the real phone: no text cut off on small cards.
- [ ] **[APK]** Speed: Home and the lists scroll smoothly with your real data.

When something fails, note the step number, take a screenshot and send it.
