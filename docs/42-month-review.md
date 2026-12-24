# 42. Month review

Insights answers "what is happening this month?". On the 1st, the question changes to "how did last month go?": did I spend more or less than the month before, where did it go, what changed most, did the budget hold. The month review answers that on one screen, and Home and a notification offer it at the right moment.

## Compare, never re-add (`review/monthReview.ts`, pure, tested)

The review computes almost nothing new. It takes what existing selectors already produce and puts two months side by side:

| Input | From |
| --- | --- |
| Cash flow of the month and the month before | `selectMonthCashFlow` (lesson 21: living spending, set aside, left) |
| Living spending by category, both months | `selectMonthSpendingByCategory` |
| The month's living spending entries | `selectSpendingForMonth` (split bills at your share, lesson 38) |
| Budget lines | `selectBudgetLines(state, month)` |
| Number of entries | `selectTransactionsForMonth` |

So the review can never disagree with Insights or the Budget screen: it reads the same numbers. `selectMonthReview(state, month, today)` in `review/selectors.ts` joins them; reselect 5 remembers results per argument, so last month's numbers are not recomputed on every render.

`monthReview` then works out:

- `spentChange` and `spentChangePercent` (null when last month had no spending: "+∞%" helps nobody).
- `rise` and `drop`: the category that went up most and the one that came down most. It walks the categories of BOTH months, so one that fell to zero (no health bills this month) can still be the drop. Changes under `MIN_CHANGE` (₹100) are noise and ignored.
- `categories`: this month's top `TOP_CATEGORIES` (5) with last month alongside.
- `noSpendDays`, `dailyAverage`, `biggest` (the largest single living expense).
- `budget`: caps kept and broken, worst first, or null without a budget.

A running month is measured up to `today` only, like Insights' average: dividing by 31 on the 10th would flatter every month.

**Today's caps.** The budget document keeps no history (lesson 10), so an old month is measured against the caps as they are now. The screen says so ("Measured against today's caps."). Storing a copy of the caps every month would fix it, at the cost of a second source of truth. Not worth it for a review.

## Where it is offered

- **Home**, days 1–7 of a month (`offeredReviewMonth`, `REVIEW_OFFER_DAYS`): a lavender strip "Your November review is ready", only if that month has entries. Derived from the date and the data, never a stored "seen" flag (same idea as the Getting-started card, lesson 32).
- **Insights**, month view: "Review November 2026" under the Reports button, for any month.
- **A notification on the 1st** at the reminder hour (`nextReviewDay`). Like the card reminders (lesson 41) it is scheduled in `useRecurringProcessor`'s cancel-all loop, only once the ledger has entries.

## The screen (`MonthReview`, `{ month? }`, default last month)

Top to bottom: a month switcher (arrows set the route param, so Back leaves in one tap; no going past the current month); the hero with living spending, the change and the savings rate; the cash-flow card and two stat tiles reused from Insights (daily average, no-spend days); Highlights (went up most, came down most, biggest expense, entries); "Where it went" rows that open the category's entries; the budget result, or "Set a budget". A month without entries shows an empty state. The words live in `t.review`; the screen adds nothing up.

## Testing

- `monthReview.test.ts`: the change and its percentage; the rise and a drop to zero; changes under the threshold; categories with last month; no-spend days, average and biggest over a whole month and over a running month; no percentage without last month; caps kept and broken; the offer window and the reminder day.
- `MonthReviewScreen.test.tsx` (RNTL, real store): opens on last month with the right comparison and savings rate; the highlights; Biggest expense opens the entry; Set a budget; the arrows; an empty month. Only `todayISO` is mocked.

## Self-test

1. Why does the review take the cash flow and category breakdown from selectors instead of summing transactions itself?
2. Why does `drop` look at last month's categories too?
3. What would change if the budget kept a copy of its caps every month?
4. Why does Home decide whether to show the strip from the date and the entries, instead of a "seen" flag?
