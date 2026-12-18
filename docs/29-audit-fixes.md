# 29. A whole-app audit: what a code review found

Three read-only reviewers each took a third of the app and looked for wrong numbers, dead ends and friction. Every finding was checked against the code before anything changed. What was fixed, and the lesson behind each:

## Wrong numbers and lost data

- **Credit card opening amount.** The field is labelled "Amount owed", but the sign defaulted to `+`, so typing 5000 RAISED net worth by 5000. Picking the card type now starts the sign negative. Lesson: a label is a promise about the sign; make the default keep it.
- **Deleting a loan left its EMI rule alive**, which kept adding "EMI" expenses for a loan that no longer existed. The loan form now deletes the linked rules first, then the loan.
- **Un-pausing a rule back-filled every skipped month** in one burst, although the checkbox said "no entries". On resume the form sets `lastGeneratedDate` to the latest due date on or before today.
- **Restore replaced the custom categories document**, dropping categories created after the backup. One document holding an array cannot be "merged by id" by Firestore, so `restoreBackup` now takes the current categories and merges them itself.
- **Re-importing notes could overwrite an income or transfer** with the same title and cut an EMI payment loose from its loan. `planImport` now only matches expenses and keeps `loanId`, `recurringId` and `goalId` on a replace (tested).

## Safety

- **Data tools** names the shared ledger it is about to wipe ("for everyone in it") and offers "Back up first".
- **Adding a household member** reads the email back in a confirm before granting full access.
- **Backup** cannot be shared while the first snapshot is still loading (it would have been an empty file that looks real).

## Less typing

- **A name is optional** on the expense form and the add-many sheet; a blank one becomes the category label, so "Petrol 500" is two taps.
- **Add-many**: the keyboard's Next key walks name -> amount -> a new line; incomplete lines are highlighted live after the first Save.
- **Search** also matches the note and the amount.
- **Home's four month tiles are buttons** (Spent opens Expenses, the others Insights or Goals), and Home waits for goals and loans before showing "Set your first goal".
- **Reminders** say "on 31 Dec", not "on 2026-12-31".

## Second pass: the items first left for later

- **Saves no longer wait on a dead connection.** A Firestore write promise resolves only when the server answers, but the local cache (and every live list) has the change at once. `services/writes.ts` adds `queued(write, ms)`: wait up to 2.5 s for the acknowledgement, then treat the write as queued. A failure that arrives in time still rejects, so the error dialog still works (tested with fake timers). `addDoc` became `doc()` + `setDoc` because `addDoc` only returns its reference after the acknowledgement.
- **Insights "By category" is living spending only** (`selectMonthSpendingByCategory`, `selectYearSpendingByCategory`), so its rows add up to the Spent number. The budget keeps the full selectors because a cap on Savings needs its total.
- **"Discard changes?"** `navigation/useUnsavedGuard.ts` wraps `usePreventRemove`. The form calls the returned `release()` before its own `goBack()` after Save or Delete.
- **Deleting an account** says how many transactions and rules use it.
- **Goals have an "Add money" button** that opens the expense form as a savings entry tagged with the goal (`AddEditExpense` takes `goalId`).
- **Loans** say plainly that interest is not part of the balance.
- **Touch targets**: small buttons are 44px, and the filter chips are taller.

## Third pass: interest and "Leave"

- **Loan balances include interest.** `loans/math.ts` gained `accrue` (walk from the start date to today: add `balance x rate x days / 365` for each gap, subtract each payment) and `instalmentsLeft` (the loan formula `n = -ln(1 - r x B / EMI) / ln(1 + r)`). `summarizeLoan` reports `interest` and `emiTooLow` (an EMI smaller than one month of interest never clears the loan). A rate of 0 gives exactly the old numbers. It is an estimate, and the detail screen says so.
- **A member can leave a shared ledger.** The rule `leavingOnly` lets a member update the household document only when the new member list is the old one minus themself and no other field changes; the member may also delete their own `memberships` entry. The service uses `arrayRemove` + `deleteField` so the write touches exactly those fields. **Republish `firestore.rules`** in the Firebase console, or "Leave" answers permission-denied.
- **Lint on Windows.** `.prettierrc` has `"endOfLine": "auto"`, so a CRLF checkout no longer fails with thousands of "Delete ␍" errors. `expo lint` caches results in `.expo/cache/eslint`; delete that folder after changing the Prettier config.

## Still open

- A write rejected AFTER the 2.5 s wait is not reported in a dialog; the live list simply drops the entry.
