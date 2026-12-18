# 32 · UX consistency: one recipe per job

Files covered: `src/components/toast/`, `src/components/ListRow.tsx`, `src/components/Text.tsx`, `src/theme/index.ts` (`fonts.mono`, `type.dialogTitle/emptyTitle/emptyBody`), the four list screens and four Add/Edit forms, `expenses/listView.ts`, `home/gettingStarted.ts`, `home/components/GettingStartedCard.tsx`, `navigation/FloatingTabBar.tsx`, `navigation/RootNavigator.tsx`, `charts/FlowChart.tsx`, `reports/screens/ReportsScreen.tsx`

## What this lesson changes

Phase D of the release audit (lesson 30). Nothing here is a bug. It is the difference between an app that was built feature by feature and one that feels like a single thing: the same gesture in the same place for the same job, a word for every icon, a reply to every tap.

## A toast for "that worked"

After Save the sheet simply closed. On a slow connection nothing said whether the expense existed; after Import or Restore a dialog demanded an OK tap for news the list already showed. `ToastProvider` (mounted once in `App.tsx`, next to the dialog) shows one quiet line above the tab bar and fades it out by itself: "Expense added · ₹140", "Imported · 12 added", "Name updated". Three rules keep it from becoming noise: one toast at a time (a new one replaces the old), nothing that needs a decision (that is the dialog's job), nothing worth keeping (that is the bell's job).

## One list row

Four screens drew their rows four ways: bordered boxes with no shadow, shadowed cards, edge-highlight rows. `ListRow` is the spec's row (icon tile, title, caption, a right slot) stacked inside one white Card with dividers, the way Settings already did it. The screens kept their information and lost their private stylesheets.

## One Add, one Delete

Add lived at the end of the list on four screens, which meant scrolling past eight rules to make a ninth; on Expenses it was a FAB with an unexplained twin. Now every list screen offers Add in the header (the pattern LoanDetail already used) and the inline button survives only in the empty state. Delete was a small chip on one form and a full-width red button, as heavy as Save, on four others; it is the small chip everywhere, labelled "Delete", with the confirm dialog unchanged.

## Words for the icons

The floating pill had icons only, and "Insights" versus "Settings" was a guess. Labels under the icons cost twelve pixels and no guessing. The Expenses filter chips said "Spent" for the kind the form calls "Expense"; one noun per kind now. The Settings row "Recurring & reminders" opened a screen titled "Recurring"; the title matches the row.

## Doors where the eye lands

Home's balance card is the biggest thing on the screen and was not tappable; it opens Accounts, and the "after loans" line opens Loans. A fresh account's Recent card said "No transactions yet" and stopped; it offers "Add your first expense", the same mint chip the hero uses for accounts. A `GettingStartedCard` lists the three steps that make the app useful (an account, an expense, a budget), ticks each one off from the data itself, and disappears when all three are done; no stored "onboarding seen" flag to get out of sync.

## Small honesties

- `Text` caps font scaling at 1.6×: the phone's accessibility setting still enlarges text, but a hero amount no longer overflows its card at 200%.
- `fonts.mono` is `Menlo` on iOS and `monospace` on Android; `'monospace'` alone is not an iOS family and fell back to the system font.
- The flow chart's SVG labels now use Manrope too; the only text in the app that did not.
- Reports show a true minus sign and `+`/`−` for the trend, through `MINUS` in `utils/format.ts`, instead of hand-typed glyphs.
- The dialog and empty-state sizes joined the `type` scale instead of living as loose numbers in two files.
- iOS modal forms gained a Close button in the header: Android has a back gesture, iOS has only the swipe, and the unsaved-draft guard intercepts the swipe.
- "Apply the filter, then total each section" on the Expenses list moved out of the screen into `expenses/listView.ts`, pure and tested, so a filtered day can never show a total its rows do not add up to.
- The hero amount shows Indian grouping while you type (`formatAmountDraft`, tested) while the state keeps the raw digits; `sanitizeAmountInput` strips the commas straight back out, so the round trip is lossless.
- The second FAB on Expenses is a labelled "Add many" pill: a one-FAB-two-option dialog would have charged the common action an extra tap to explain the rare one.
- `ListRow` has ONE thing on the right, an amount (`value`, `valueTone`, `valueNote`) or a chevron, never both; extras have fixed homes: `badge` after the title, `progress` under the caption. The header Add is `Button size="xs"`, a 32px pill whose hit slop makes the 44px target.

## Try it

1. Add three expenses in a row and watch the toast replace itself instead of stacking.
2. Turn the phone's font size to maximum and compare Home before and after the 1.6× cap (git stash the `Text` change).
3. Sign in with a fresh account and tick off the Getting started card one step at a time.
