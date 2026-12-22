# 11 · Dashboard and charts

Files covered: `src/features/dashboard/*`, `src/components/charts/BarChart.tsx`, `src/components/Card.tsx`, `src/features/expenses/selectors.ts`, `src/features/expenses/screens/ExpensesListScreen.tsx`, `src/utils/format.ts`

## What this lesson adds

- The **Dashboard** tab (replacing Stats): a Month / Year switch with previous / next arrows, three stat tiles, a comparison with last month, a bar chart of spending by day or by month, the category breakdown, and the budget bars from lesson 10.
- The **Expenses** list grouped by day with a subtotal per day, and the same month navigation.
- The amount field now **refuses letters** (the emulator's hardware keyboard ignored `keyboardType`).

## Day, month, year are all string prefixes

Every expense stores `date` as `"YYYY-MM-DD"`. That one decision (lesson 07) makes every period filter a `startsWith`:

```ts
items.filter((item) => item.date === '2025-12-10')      // a day
items.filter((item) => item.date.startsWith('2025-12')) // a month
items.filter((item) => item.date.startsWith('2025'))    // a year
```

Even comparisons work: `'2025-11' < '2025-12'` is true as strings. `elapsedDays` in the dashboard relies on this to decide whether a month is past, current or future. Had we stored `Date` objects or Firestore Timestamps, each of these would be a time-zone bug waiting to happen.

The new helpers in `utils/format.ts` are all pure string or calendar arithmetic: `shiftMonth('2025-01', -1)` is `'2024-12'`, `daysInMonth('2025-02')` is 28 (day 0 of the next month is the last day of this one), `datesOfMonth`, `monthsOfYear`, `formatDayHeading`.

## Time series need empty slots

`selectDailyTotalsForMonth` returns one point **per calendar day**, including days with no spending:

```ts
return datesOfMonth(month).map((date) => ({
  key: date,
  label: String(Number(date.slice(8))),  // "2025-12-07" -> "7"
  total: totals.get(date) ?? 0,
}));
```

Build the series from the calendar and look up the totals, not the other way round. A month with expenses on three days must still draw 31 columns; the gaps are the information.

`selectMonthlyTotalsForYear` does the same over `monthsOfYear`. Both are memoized, and Reselect 5 caches per argument, so flipping between November and December does not recompute either.

## Averages only over days that have happened

On the 5th of the month, "total ÷ 31" makes every month look cheap. The dashboard divides by elapsed slots:

```ts
function elapsedDays(month: string, today: string): number {
  const thisMonth = today.slice(0, 7);
  if (month < thisMonth) return daysInMonth(month); // past month: all its days
  if (month > thisMonth) return 0;                  // future: nothing yet
  return Number(today.slice(8));                    // current: today's day number
}
```

This runs in the component, not in a selector, because it depends on the **clock**. A selector must be a pure function of state; `todayISO()` changes without any action being dispatched. The same reasoning keeps `formatDayHeading` ("Today", "Yesterday") out of `selectMonthSections`.

## Drawing a chart with react-native-svg

`BarChart.tsx` has no dependency beyond `react-native-svg`, and the whole thing rests on one function:

```ts
const y = (value: number) => baseline - (value / maxValue) * plotHeight;
```

That is a **scale**: it maps a data value to a pixel. SVG's y axis grows downward, hence the subtraction from the baseline. Every bar is then `<Rect x={x(i)} y={y(value)} height={baseline - y(value)} />`. Line charts, area charts and scatter plots are the same scale applied to different shapes.

Details that make it read well:

- **A "nice" maximum.** `niceCeil(1234)` is `2000`, so grid labels say 0 / 1k / 2k instead of 0 / 617 / 1234.
- **Measure first.** SVG needs pixel sizes, so the chart renders nothing until `onLayout` reports its width.
- **One tap handler for the whole chart.** `locationX ÷ slotWidth` tells us which column was tapped. Simpler and more reliable than a touch target per bar, and it works for 31 columns that are 7 px wide.
- **The tooltip is just more SVG**: a `Rect` and a `Text`, clamped so it stays inside the chart for the first and last columns.
- **Axis text wears the muted text colour**, never the series colour. Grid lines use the border colour. Decoration stays recessive so the bars stand out.

## Chart design rules we followed

These are design-system-agnostic rules, worth knowing by heart:

1. **Pick the form from the data's job.** "How much per day" is a magnitude over time: bars. "Which category is biggest" is a ranked comparison: a sorted list with bars, which reads faster than a pie. The three stat tiles are a "chart" too: a hero number is the right form when the answer is one value.
2. **One series, one hue.** The daily chart is all primary blue; the current day is full strength and the rest are dimmed. The category list uses the category colours, which were checked with a colour-blindness simulator: every adjacent pair stays distinguishable.
3. **Status colours are reserved.** Amber and red appear only for "warning" and "over", never as a fourth series.
4. **Never two y-axes.** If you ever want "spending and number of expenses" on one chart, draw two charts.
5. **Text in text colours.** Values, labels and legends use `text` / `textMuted`; a coloured dot beside them carries the identity.
6. **Show the exact value on demand.** On the web that is hover; on a phone it is a tap. A chart with no way to read a value is decoration.

## Period navigation is local state

```ts
const [period, setPeriod] = useState<Period>('month');
const [month, setMonth] = useState(currentMonthKey);
const [year, setYear] = useState(currentYearKey);
```

Which month the dashboard shows is not shared with any other screen, so it does not belong in Redux. The list screen has its own `month` state for the same reason; the two tabs can show different months. If you later want them linked, lift the value into a small `ui` slice. Start local, promote when a second consumer appears.

Hooks cannot be called conditionally, so the dashboard calls **both** the month and the year selectors on every render. That is fine: memoized selectors return their cached result instantly when inputs did not change.

## SectionList: grouping the list by day

`FlatList` takes `data: Item[]`. Its sibling `SectionList` takes `sections: { data: Item[] }[]` and renders a header before each group:

```tsx
<SectionList
  sections={sections}                       // ExpenseSection[]: { date, total, data }
  renderItem={renderItem}
  renderSectionHeader={({ section }) => (
    <DayHeader title={formatDayHeading(section.date)} total={section.total} />
  )}
  stickySectionHeadersEnabled={false}
/>
```

`selectMonthSections` builds the groups in one pass because `selectAllExpenses` is already sorted newest-first: equal dates are adjacent, so "start a new section when the date changes" is enough. No `groupBy`, no second sort.

The summary card at the top is now a row with ‹ › arrows. The month total uses `adjustsFontSizeToFit` so "₹1,23,456.00" shrinks instead of wrapping.

## Defensive input

`keyboardType="decimal-pad"` is a request, not a guarantee. The Android emulator's hardware keyboard, external keyboards and some third-party keyboards type whatever they like. `sanitizeAmountInput` keeps digits and a single dot with at most two decimals, and runs on every keystroke:

```tsx
onChangeText={(text) => setAmount(sanitizeAmountInput(text))}
```

Validate at the boundary where the data enters, then trust it downstream.

## Self-test

1. Change `niceCeil` to return `value` unchanged. What do the grid labels look like for a month where the biggest day was ₹1,234?
2. Why does `elapsedDays` live in the component and not in `selectors.ts`?
3. The year chart passes `labelEvery={1}` and the month chart `labelEvery={5}`. What breaks on a narrow phone if you pass `1` for days?
4. Add a "week" period. Which files change? (Hint: one helper, one selector, one branch in the dashboard.)

## Added later: collapsible days and search

Forty expenses in a month made the list a scroll marathon, so the list screen gained two controls without a second list component:

- **Collapsible days.** A collapsed day is simply a section with `data: []`: SectionList then draws only its header, which shows the count and the day total. The newest two days start open; tapping a header flips it, and "Expand all / Collapse all" sets a mode that per-day taps override. The precedence (tapped day › all-mode › default) is one expression in a `useMemo`.
- **Search.** A text box filters rows by title or category label before grouping. While searching every matching day is forced open, and day totals are recomputed from the matches so the numbers never lie about what is on screen.

- **Days / Categories switch.** A second selector, `selectMonthCategorySections`, groups the same month by category, biggest first. The component normalises both groupings to one `ListSection` shape (key, title, total, data, optional icon and colour), so the collapse, search and header code is shared. In the Categories view every group starts closed, which makes the list read as a breakdown: one row per category with its count and total, tap to see the expenses behind it.

All of it is view state (`useState`) derived on top of memoized selectors. The selectors group the whole month once; the component decides which grouping to show and how much of it is open.

## Added later: tap a category on the dashboard

Every "By category" row is now a `Pressable` that opens `CategoryExpensesScreen` with two route params: the category id and the period (`"2025-12"` or `"2025"`, whichever the dashboard is showing). Three things worth noticing:

- **No new data, one new selector.** `selectExpensesForCategoryInPeriod(state, period, category)` filters the list already in Redux; `selectCategorySectionsInPeriod` groups it by day with the same `groupByDay` helper the list screen uses. A new view of the data is a new selector, not a new fetch.
- **One filter for both periods.** Dates are ISO strings, so `date.startsWith(period)` is the month filter when `period` is 7 characters and the year filter when it is 4. Storing dates as strings keeps paying off.
- **The screen names itself.** The header title is the category's label, which comes from the category registry (built-ins plus the user's own), so the screen calls `navigation.setOptions({ title })` in a `useLayoutEffect`. The navigator only knows a placeholder. `useLayoutEffect` runs before the first paint, so the placeholder is never seen.

Rows reuse `ExpenseItem`, so tapping one opens the same edit screen as the list.

## Later: Day / Week / Month on the Expenses tab

A month of day cards was a long scroll (30 collapsed rows). The tab now has a **Day | Week | Month** switch next to its title, and everything under it (hero total, top spending, the list) covers that period; the arrows step one day, week or month.

- **Ranges, not prefixes.** A week can straddle two months (28 Dec – 3 Jan), which no `startsWith` covers. `expenses/period.ts` (pure, tested in `period.test.ts`) makes a `Period` an inclusive `{ mode, start, end }` of ISO dates: `periodContaining`, `shiftPeriod`, `switchMode` (keeps you around the date you were looking at, never past today), `rangeLabel` and `groupByWeek`. Weeks run Monday to Sunday. ISO strings compare correctly as text, so "in range" is `start <= date && date <= end`.
- **Selectors take the Period object** (`selectPeriodSections`, `selectPeriodCategorySections`, `selectPeriodCashFlow`, `selectPeriodTopCategories`). The screen keeps that object in `useState`, so each render passes the same reference and `createSelector` returns its cached result; building `{ start, end }` inline would recompute every render.
- **Group one level finer than the period.** Month defaults to **Weeks** (4-5 cards, the newest open, weeks clipped to the month: "1 – 6 Dec"), with Days and Categories still offered; Week defaults to Days; Day shows one open list. Changing the mode resets view state in the handler, like changing the month did.
- Budget alerts stay monthly: they follow the month the period starts in.
