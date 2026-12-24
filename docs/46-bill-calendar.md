# 46. Bill calendar

By lesson 45 the app knows a lot of due dates, but each in its own screen: recurring rules (18), loan EMIs (19), card bills (41), yearly expenses (44), likely subscriptions (43). "What do I have to pay this week?" meant opening five screens. The bill calendar puts them all in one month.

## Place, never recompute (`calendar/billCalendar.ts`, pure, tested)

`billCalendar(input)` takes the outputs other modules already produce and only places them on dates:

| Source | From | Shown | Done when |
| --- | --- | --- | --- |
| rule | the rules; every `occurrence` in the month (weekly rules several times) | each due date | `isEnteredForPeriod`: an entry tagged with the rule exists in that period |
| loan | `LoanSummary` of open loans with an EMI and a due day | the due day, clamped to short months | a payment with the loan's id in that month |
| card | `CardCycle` (lesson 41) | the statement due in the month; the open cycle's NEXT due as an estimate of what it has spent so far | the bill is paid |
| fund | `GoalSummary` of a sinking fund (lesson 44) | its due date this year | the fund is ready |
| subscription | `RepeatSuggestion` (lesson 43) | the next expected payment | never: it is only expected |

Statuses: **done**, **due** (still ahead), **overdue** (the date has passed with nothing entered), **expected** (an estimate, not a commitment). A loan whose EMI already has a rule is shown once, as the rule, the same rule Home's Upcoming card follows.

`calendarTotals` gives the three numbers on top: everything going out in the month, what is **still to pay** (due + overdue), and the next 7 days (including anything overdue). Money IN (a salary rule) is on the calendar but is not a bill, so it is left out of the totals. Transfers to a card count: paying a card bill is money leaving the bank. `monthGrid(month)` lays the month out as Sunday-first weeks, padded with nulls.

`selectBillCalendar(state, month, today)` joins rules, transactions, loan summaries, card cycles, goal summaries and repeat suggestions. Each of those is already memoized, so the calendar recomputes only when one of them changes.

`isEnteredForPeriod` now takes a `readonly Transaction[]`, so the calendar can pass the store's list without copying it once per due date.

## The screen (`BillCalendar`, `{ month? }`)

- A month switcher (arrows set the route param). The hero shows "Still to pay this month" and "₹X going out this month · ₹Y in the next 7 days".
- A month grid: one dot per day with dues, coloured by the most urgent one (peach overdue, sand due, neutral expected, mint done). Today has a ring. Tapping a day shows only that day; tapping again, or Show all, shows the month. Changing the month clears the day in the same tap, never in an effect.
- The dues as rows: source icon, status badge, amount (a card's estimate says "so far"). Each row opens where the due lives: the rule (or a remind-only rule's entry form, as on Home), the loan, the card, the goal, or Recurring for a subscription.
- Rules is in the header. Home's Upcoming card now links to the calendar.
- Settings gains three rows: Bill calendar, and the Month review and Net worth history screens from lessons 42 and 45, which until now were reachable only from Insights and Accounts. Routes with optional params do not fit Settings' no-param route type, so those rows use the row's existing `onPress`.

## Testing

- `billCalendar.test.ts`: weekly and monthly rules in one month, entered vs overdue vs due, income direction, remind-only flag; a loan EMI paid this month, and hidden when a rule pays it; a card's due bill and next cycle's estimate a month later; a ready sinking fund and an expected subscription; the totals leaving income out; the Sunday-first grid.
- `BillCalendarScreen.test.tsx` (RNTL, real store): still to pay counts only the rule not yet entered; a tapped day narrows the list; a row opens its rule.

## Self-test

1. Why does the calendar take `CardCycle` and `GoalSummary` instead of working the dates out itself?
2. Why is a salary rule on the calendar but not in "still to pay"?
3. A loan has an EMI rule. Why is it shown only once, and as which?
4. Why is the next card bill "expected" while this month's is "due"?
