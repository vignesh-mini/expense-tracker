# 20 · Data tools: starting over on purpose

Files covered: `src/features/settings/dataTools.ts`, `src/features/settings/screens/DataToolsScreen.tsx`, the `delete*` batch functions in each service, one reducer case in each slice

## What this lesson adds

Settings → **Data tools**: tick *Income & transfer entries*, *Accounts*, *Recurring rules*, *Loans*, or (in a separate danger zone, off by default) *Expenses*, confirm once, and they are gone. Everything unticked stays exactly as it was.

Starting over is a real need: a wrong first setup, a test run with made-up numbers, a new financial year. Without a tool, people delete rows one at a time for five minutes and then stop using the app.

## Four thunks, one screen

`dataTools.ts` has one thunk per kind of data. Each reads the ids from state, calls a batch delete in that feature's service, and returns the ids. Each feature's slice listens for its thunk's `fulfilled` action and clears itself. The screen only composes them, in a deliberate order:

1. recurring rules, then loans: a rule that outlived its loan or account would keep creating entries;
2. transactions of the chosen kinds;
3. accounts last.

Batch deletes are atomic in chunks of 400 (Firestore's limit is 500 operations per batch), the same pattern as the importer (lesson 14).

The thunks live in `settings/`, not in the features they delete from, because "wipe everything" is a settings concern. The features expose only the primitive (`deleteExpenses(uid, ids)`); the policy of what to wipe, and in what order, sits with the screen that asks for it.

## The one UI rule that matters here

Destructive actions get **one** confirmation that names exactly what will happen ("This removes 2 accounts, 3 recurring rules..."), not two generic "Are you sure?" dialogs. People stop reading the second one. The expenses tick is separated and off by default because it is the data people least expect to lose.

## Self-test

1. Why does the screen delete rules before accounts rather than the other way round?
2. The thunks read ids from Redux state, not from Firestore. When could that miss a document, and does it matter here?
3. Add an "Export before deleting" step. Which lesson's code would you reuse?
