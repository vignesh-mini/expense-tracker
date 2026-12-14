# 22 · Reports and export: the longer view, and a CSV for the spreadsheet people

Files covered: `src/features/reports/` (`trends.ts`, `csv.ts`, `selectors.ts`, `exportService.ts`, `screens/ReportsScreen.tsx`), `src/components/charts/FlowChart.tsx` and `charts/scale.ts`, the `Reports` route, entries on the Dashboard and in Settings

## What this lesson adds

Settings → **Reports & export** (also a link under the Dashboard's cash flow card):

- **Cash flow by month**, 6 or 12 months: an outlined bar for money in, a stacked bar for money out (living spending + set aside), and a row per month with what was left and the share kept.
- **This month vs the 3 months before**, per category: the amount, the average, and ▲ 20% / ▼ 100% in red or green.
- **Export**: this month or everything as a CSV, straight into the OS share sheet (Drive, WhatsApp, email, Files).

## The maths is three pure functions

`monthKeysEnding('2026-12', 6)` gives the six keys ending in December. `monthlyFlows(transactions, months)` buckets every transaction by `date.slice(0, 7)`, splits expenses into living spending and set aside (lesson 21's `SET_ASIDE_CATEGORIES`), ignores transfers, and hands each bucket to `toCashFlow`. A month with nothing recorded is a **zero row**, not a missing one, so the chart's columns stay aligned with the calendar.

`categoryTrends(transactions, month, lookback)` compares this month's living spending per category with the mean of the earlier months. One rule worth noticing:

```ts
const divisor = activeMonths.size; // months that have ANY spending, not `lookback`
```

Someone who started tracking last month has one month of history, not three. Dividing by three would make every category look like it tripled. The test "averages over the months that have data" pins this.

All three are in `trends.ts` with no imports beyond types, `toCashFlow` and `shiftMonth`. The selectors in `selectors.ts` only wire them to `selectAllTransactions` with `(state, month, count)` arguments, the same per-argument memoisation as lesson 11.

## A stacked bar is a bar that starts higher

`FlowChart` is `BarChart` with two additions. Two bars share one slot (`xIn`, `xOut`), and the set-aside rectangle starts where the spending rectangle ends:

```ts
const spentTop = y(point.spent);
const stackTop = y(point.spent + point.setAside);
<Rect y={spentTop} height={baseline - spentTop} />        // spending, from the baseline
<Rect y={stackTop} height={spentTop - stackTop} />        // set aside, on top of it
```

Income is drawn as an outline, not a third fill: the outline reads as the container, the stack as what came out of it, and the gap between them is the money that stayed. `niceCeil` moved to `charts/scale.ts` so both charts share it.

## CSV: pure text first, the file system last

`toCsv(transactions, names)` returns a string. It resolves ids to names (account, loan, goal, category label) because the file is for a human in a spreadsheet, not for re-import; it writes amounts as positive numbers with a `kind` column, like the app's own model; it uses CRLF line ends and starts with a UTF-8 byte order mark so Excel on Windows shows ₹ and Tamil titles instead of mojibake. `csvEscape` quotes a field only when it holds a comma, a quote or a line break, doubling inner quotes. All of it is tested without touching a file.

`exportService.ts` is the one file that imports `expo-file-system` and `expo-sharing`, the same isolation rule as `services/firebase.ts`:

```ts
const file = new File(Paths.cache, fileName);
file.create({ overwrite: true });
await file.write(text);
await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Share export', UTI: '...' });
```

This is the object-based `File` API that replaced the old `writeAsStringAsync` in SDK 54 (the old one still exists under `expo-file-system/legacy`). The cache directory is the right home: the OS may clear it, and the file only has to live long enough for the share sheet to copy it. Both modules are **included in Expo Go**, so no development build. Checked against the SDK 58 docs before writing, as `AGENTS.md` demands.

## Try it

1. Settings → Reports & export. With one month of data the chart has one pair of bars; the trend card says comparisons need an earlier month.
2. Tap a month's bars: the tooltip shows in and out.
3. Share December as CSV → pick Drive or email yourself → open in Sheets: the SIP row says `Investment`, `Kotak`, `yes` (recurring) and the goal's name.
4. Next month, come back: every category gets a ▲/▼ against December.

## Exercises

- A **year in review** card: total in, total spent, best and worst month, from `monthlyFlows` over `monthsOfYear`.
- Export a **PDF** of the month: `expo-print` renders HTML to a file; reuse `toCsv`'s row builder for the table.
- Let the user pick the **comparison window** (3 vs 6 months) with a `Segmented`; the selector already takes `lookback`.
