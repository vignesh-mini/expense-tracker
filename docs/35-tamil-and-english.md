# 35. Tamil and English (i18n)

"Kanaku vazhaku" is Tamil; now the app can be too. Settings › App › **Language** switches between English and தமிழ். Until the user chooses, the app follows the phone's language. The Tamil is simple spoken Tamil (செலவு, வரவு, கணக்கு); words Tamil speakers say in English anyway stay English: Bank, UPI, EMI, Card, Sync, Refund.

## No library, a typed dictionary

The Expo localization guide lists i18n-js, react-i18next, Lingui and others. This app needs two languages and no translation-management service, so it uses something a learner can read in one sitting:

- `src/i18n/en.ts` is the SOURCE dictionary, grouped by where words appear (`home`, `expenses`, `form`, `settings`, ...). Its TYPE is the contract: `type Strings = typeof en`.
- `src/i18n/ta.ts` is declared `export const ta: Strings = { ... }`. A missing or misspelt key is a COMPILE error, not a blank label a user finds.
- Text with a number in it is a FUNCTION: `items: (n) => ...`. Each language owns its plural and its word order (`versus(arrow, percent, span)` puts the span first in Tamil). Components never glue fragments together.
- In a component: `const t = useT();` then `t.home.recent`, `t.common.items(3)`. `t` is the dictionary object itself, so there are no string keys to mistype and autocomplete works.

## Where the language lives, and why Redux

`src/i18n/languageSlice.ts` keeps `language: 'en' | 'ta'` in the store. A React context would serve components, but SELECTORS need the language too: `selectCategoryMetaMap` now builds the built-in categories' labels from `stringsFor(language)`. Every list, picker, chart and budget line reads labels from that map, so "Groceries" becomes "மளிகை" everywhere at once without any of them knowing languages exist. Custom categories keep the name the user typed. `INCOME_OPTIONS` (a constant) became `selectIncomeOptions` for the same reason.

The language is device-local, like Remember me: not reset on sign-out or ledger switch, saved in AsyncStorage by `languageService.ts`, which is also the only importer of `expo-localization` (`getLocales()[0].languageCode`, included in Expo Go).

## Dates outside React

`utils/format.ts` formats dates in plain functions called from everywhere. They read `src/i18n/locale.ts`, a module value: `dateLocale()` gives `en-IN` or `ta-IN` to `toLocaleDateString`, and "Today"/"Yesterday" come from `currentStrings()`. `applyLanguage(dispatch, language)` writes that module value FIRST, then dispatches, then saves, so the re-render that follows already formats dates in the new language. Money stays `en-IN` in both languages (₹1,86,191), as Tamil bank apps show it.

Two code changes this forced, both worth remembering:

- `heroLabel` used to compare the heading TEXT to `'Today'`. In Tamil the heading is "இன்று", so the comparison silently failed. Compare data (dates), never display text.
- Dialog default labels (OK, Cancel) are read with `currentStrings()` when the dialog OPENS: the provider's API object is memoized once, so a `useT()` value captured at mount would stay English forever.

## Startup

`App.tsx` loads the language (saved choice, else the phone's) while the splash screen is still up, alongside the fonts, and only hides the splash when both are ready. No first frame in the wrong language.

## Status

Batch A, done: tab bar, Home (balance card, tiles, recent, upcoming headers, getting started), Expenses tab (periods, groupings, search, filters, empty states, top spending), the Add expense form, Paid from, new-category panel, Settings (all rows plus the Language row), the offline strip, budget banner, dialogs' default buttons, the unsaved-changes dialog, OTA footer, category and income-source names, dates.

Round 2, after the first device check: Insights (period switch, cash-flow card, averages, chart, comparison, breakdowns) and Notifications; the Expenses hero count and group counts; the Home goal card and Upcoming wording ("due in 3 days", "this month · not entered yet"), which now come from `describeDue` / `describePace` reading `currentStrings()` like the date helpers; shorter Tamil where the phone showed truncation ("16 உள்ளன", "தொடர் பதிவுகள்"); the kind chips wrap instead of running off-screen.

**Stored English titles.** An entry saved without a name stored its category's ENGLISH label as its title, so a Tamil row read "Other" over "மற்றவை". `displayTitle(title, category, meta)` in `categories/selectors.ts` shows a title that is empty or exactly the built-in English label as the category's label in the current language; anything the user typed is shown as typed. Data is not rewritten: the fix is in display, so switching back to English shows "Other" again.

Batch B: every stack header title (`RootNavigator` reads `t.nav`, including the screens of later batches), Accounts, Set balances, Add/Edit account, Categories, Budget (form, progress rows, and `'Living expenses'`, which is built INSIDE `selectBudgetLines`, so that selector now takes `selectLanguage` as an input), category drill-down, the category grid, the goal picker, Add many and Import from notes. Two lint warnings were real bugs: a `useLayoutEffect` that sets a header button with `t.common.add` must list `t` in its dependencies, or the button keeps the old language after a switch.

Batch C: Recurring (list and form), Loans (list, detail, form), Goals (list and form) and Reports. Four constants that carried English labels are gone: `FREQUENCY_LABEL`, `PERIOD_WORD` and `DIRECTION_LABEL` became `t.rules.frequency`, `t.recurring.period` and `t.loans.direction`, `LOAN_TYPE_META` keeps only icon and colour (names in `t.loans.types`), and the goal swatch names moved to `t.goalsScreen.colourNames`, keyed by the same hex. Deleting the label instead of leaving it beside the dictionary means a screen that still reads it fails to COMPILE. Fixed lists of options (`KIND_OPTIONS`, `RANGE_OPTIONS`) moved inside their components, since a module constant is built once, before any language is known.

**Stored text, once.** `emiRuleFor` builds a rule's title ("EMI: Gold loan") and note, which are SAVED; it reads `currentStrings()`, so a rule made in Tamil is stored in Tamil and stays so, like anything the user types. Writing that test found an old slip: a lent loan's repayment rule said "To Suresh"; it now says "From Suresh" (`ruleNote[direction]`). The CSV export stays English on purpose: its columns are for spreadsheets, not for reading in the app.

Batch D, the last: Login and Sign up (the footer pills and the privacy link too), Profile, Delete account, Household, Backup, Data tools, the crash screen and the Insights budget intro. Much of this batch's text is built OUTSIDE components, and each kind got the tool that fits it:

- **Pure modules and services** (`firebaseErrors.toErrorMessage`, `backup.parseBackup` reasons and warnings, the notes parser's warnings, thrown errors in `authService`, `accountDeletion`, `profilePhoto`, the household thunks) call `currentStrings()` when they RUN, like `describeDue`. They stay pure and testable: in a test the language is English unless the test switches it. The Firebase code table moved into the dictionary (`errors.firebase`), keyed by code.
- **Selectors that build words** (`selectLedgerScope`, `selectLedgerOptions`: "My ledger", "shared by …") take `selectLanguage` as an input, like `selectBudgetLines`, so a switch recomputes them.
- **A class component** (`ErrorBoundary`) cannot call `useT`, so it reads `currentStrings()` in `render`.
- **Stored text** (`defaultHouseholdName`, written as the household's name when the first member is added) is written once in the language in use, like the EMI rule title.

`BACKUP_COLLECTIONS` lost its `label` (names in `t.backup.collections`), and one more "compare data, not text" fix: Profile's photo and verify sheets decided what to do by comparing the picked button's LABEL (`picked === 'Take a photo'`), which a translation silently breaks. Each action now carries an `id` and the code compares that.

**Still English, on purpose:** the brand tagline under the logo (Learn • Calculate • Grow), the CSV export's columns, the setup screen a developer sees when `.env` is missing, and notification texts already stored in the tray (written in English when they were raised).

## Testing

`src/i18n/__tests__/language.test.tsx` switches a real store to Tamil and checks the three paths together: a selector label (`selectCategoryMetaMap`), a rendered row (`useT`), and a date helper ("இன்று"). It resets the module language after each test, since that value outlives a single render.

## Self-test

1. Why does `ta.ts` import only a TYPE from `types.ts`, and what would break if it were typed loosely as `Record<string, unknown>`?
2. A new category "Petrol" was added to `EXPENSE_CATEGORIES`. What fails to compile, and in which files?
3. Why does `applyLanguage` set the module value before dispatching, not after?
