# 14 · Import from notes

Files covered: `src/features/expenses/importParser.ts`, `src/features/expenses/categorize.ts`, `src/features/expenses/screens/ImportExpensesScreen.tsx`, `src/features/expenses/expensesService.ts` (`upsertExpenses`), `src/features/expenses/expensesSlice.ts` (`importExpenses`)

## What this lesson adds

Settings → **Import from notes**. Paste a month of expenses in the format many people already keep in a notes app, check the preview, tap Import. Every line becomes an expense with a guessed category. Pasting the same notes again replaces the matching rows instead of duplicating them.

```
Month of December
Dec --> 5
Gold loan -- 11500
Fruits -- 150 + 190
Hospital -- fee -- 250
Total -- 12091
```

## The parser is a pure function

`parseExpenseNotes(text, options)` takes a string and returns `{ items, warnings, month, total }`. It imports nothing from Redux or Firebase, and even "today" is injectable. Three consequences:

- It can be unit tested with a string and an expected array, no mocks.
- Calling it on every keystroke is safe, which is how the preview stays live.
- It can be reused anywhere: a share-sheet target, a CLI, a Cloud Function.

Inside it is a small **line grammar** handled with regular expressions: a month header (optional, only the year matters), a day header (`Dec --> 5`), and item lines split on `--`. The last segment is the amount, everything before it is the title, so `Hospital -- fee -- 250` becomes "Hospital - fee". Amounts may be sums (`150 + 190`); the breakdown is kept in the note field so nothing the user typed is lost.

The guiding rule: **be tolerant and report, never throw.** A note with one odd line should import the other forty and say which one it skipped. `Total -- N` lines are not imported, but they are compared against the items above them; a mismatch becomes a warning (the sample December notes have one on the 6th).

## Guessing categories

`guessCategory(title)` is a keyword list, first match wins. It is the simplest classifier there is and it is wrong sometimes; that is what the preview and the edit screen are for. Two details worth copying:

- **Order encodes judgment.** "Small onion" must hit `vegetables` before `groceries`; "Chicken 1kg" must hit `groceries` before `food`. The same trap appears whenever a specific category is split out of a general one: `petrol` sits above `transport` and `investment` above `savings`, and the fuel / SIP keywords moved out of the general rule entirely. Leave a keyword in both and the earlier rule silently wins.
- **The user's own categories go first.** A custom "Baby care" category matches any title containing those words before any built-in rule runs. The most specific signal wins.

## Add or replace

Re-importing is the normal case (people fix a typo in their notes and paste again), so duplicating everything would make the feature unusable. `planImport(items, existing)` pairs each parsed row with an existing expense on the same day with the same title, case-insensitively. The n-th "Snacks" on a day pairs with the n-th stored "Snacks" on that day; anything unpaired is an add. It is pure too, which is why the screen can run it for the preview and the thunk can run it again for the write with identical results.

## Batched writes

`upsertExpenses` turns the plan into one Firestore **batch**: `set` for new documents, `update` for replacements, one `commit`. Three properties you get for free:

| Property | Why it matters here |
|---|---|
| Atomic | Either every row lands or none does. No half-imported month. |
| One round trip | 40 rows cost one network call instead of 40. |
| Ids before writing | `doc(collection)` with no path mints an id locally, so the reducer can insert the rows with their real ids the moment the batch resolves. |

Batches are capped at 500 operations, so the service splits larger plans. The thunk reads the current items from `getState()` to build the plan, then the reducer applies the result: new rows are unshifted, replaced rows are patched in place.

## Preview before commit

Nothing touches Firestore until the button. The preview shows the count of adds and replacements, the month, the total, every warning, and each row with its guessed category and a "replace" tag where relevant. Showing the plan before executing it is a pattern worth using for every bulk action: imports, deletes, migrations.

## Self-test

1. Add support for a `Dec 5:` style day header. Which regex changes, and does anything else?
2. Why does `planImport` consume matches with `shift()` instead of just checking `has()`?
3. What happens if the batch commit fails halfway through a 1,000-row import? Which rows exist afterwards?
4. The classifier maps "tablet" to health. A user buys an iPad. What is the cheapest fix that keeps the medicine case working?

## Note added in lesson 21: which account paid?

Notes never say. Before lesson 21 every imported entry carried `accountId: null`, so a bank account's derived balance ignored a whole month of spending and read far too high. The import screen now has an **Account** card (an `AccountPicker`, default: the first account) and stamps that id on every item at import time:

```ts
const items = result.items.map((item) => ({ ...item, accountId }));
```

The parser is untouched and still pure. One account for the whole batch is a deliberate simplification: people who keep notes usually pay from one account, and any exception is a single tap on the entry afterwards.
