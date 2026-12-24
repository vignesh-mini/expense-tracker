# 53. Year in review

The month review (lesson 42) answers "how did last month go?". In January the bigger question is the year: did I spend more than last year, which months hurt, where did it all go, am I better off than a year ago? This lesson is the month review's yearly sibling, built the same way.

## Compare, never re-add (`review/yearReview.ts`, pure, tested)

`yearReview(input)` takes numbers other selectors already produce:

| Input | From |
| --- | --- |
| The year's and last year's cash flow | `selectYearCashFlow` (lesson 21) |
| Living spending by category, both years | `selectYearSpendingByCategory` |
| Twelve monthly rows | reports' `monthlyFlows` (lesson 22) |
| The year's living spending entries | `selectSpendingForYear` |
| Net worth at each month end | `selectNetWorthHistory` (lesson 45) |

It works out:
- the change from last year in rupees and percent (no percent without last year's spending);
- the **costliest** month;
- the **lightest** month among FINISHED months that had spending (a month with nothing is untracked, not light);
- the **best saving** month by savings rate;
- the top 5 categories with last year alongside;
- the biggest single expense;
- no-spend days;
- net worth from the last month end BEFORE the year (else the year's first point) to its last.

A running year counts only the months and days that have begun.

`selectYearReview(state, year, today)` in `review/selectors.ts` joins them. Two small memoized helpers give it the year's monthly rows and entry count.

## Where it is offered

- **Home**, 1–15 January (`offeredReviewYear`): "Your 2026 in review is ready", if that year has entries. It is derived from the date and the data, never a stored flag, like the month strip (and it sits above it).
- **Insights**: the review button now follows the period. Month view opens the month review, year view opens "Review 2026".
- **Settings › Insights › Year in review**.

## The screen (`YearReview`, `{ year? }`, default last year)

- A year switcher (no going past this year). The hero shows living spending, the change from last year, and the share of income kept.
- The cash-flow card (Insights' own), with tiles for no-spend days and entries.
- **Highlights**: costliest month, lightest month, best saving month (kept 41%), biggest expense, and net worth over the year (₹1,00,000 → ₹2,40,000, +₹1,40,000).
- Spending by month as twelve bars (`BarChart`).
- Where it went: the top categories with last year, each opening its entries for the year.
- The comparison words are the month review's (`t.review.*`), so the two read alike.

## Testing

- `yearReview.test.ts`: a finished year against the one before; costliest, lightest (skipping a month with no spending) and best saving months; top categories with last year, the biggest expense, the net worth change; no-spend days over 365 days; a running year's months and days; net worth starting inside the year when nothing came before; the January offer window.
- `YearReviewScreen.test.tsx` (RNTL, real store): opens on last year with the change and savings rate; highlights and the year arrows; a year without entries.

## Self-test

1. Why is a month with no spending not the "lightest month"?
2. Where does the year's net worth start, and why not at its first month end?
3. Why does the screen reuse the month review's comparison words?
4. Why is the January strip derived and not a "seen" flag?
