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

## Known and left for later

- Saves await the server, so on a dead connection the Save button spins although the entry is already queued locally. The fix is to stop awaiting the acknowledgement; it changes every write thunk, so it deserves its own lesson.
- Loan balances ignore interest (`remaining = principal - paid`).
- Deleting an account does not say how many entries point at it.
- Insights "By category" includes savings and investments while "Spent" does not.
- A half-filled form can be left with Back without a warning.
