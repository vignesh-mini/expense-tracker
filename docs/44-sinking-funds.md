# 44. Sinking funds

Some expenses come once a year: car insurance in March, school fees in June, Deepavali in October. Paid from one month's income they wreck that month. Paid from a little set aside every month, they are just another line. That little-every-month pot is a **sinking fund**: "₹12,000 by 15 March, so ₹3,000 a month from now".

A savings goal (lesson 21) already does most of this: a target, a date, contributions tagged with the goal, a monthly pace. What it lacks is the YEAR: once the bill is paid, a goal stays "reached" forever, while a sinking fund should start again for next March.

## One optional field: `repeatYearly`

`Goal.repeatYearly` (optional, additive, read as `false` when missing). The goal form shows "Repeats every year (a yearly expense)" under the date. The target date becomes the next due date. Everything else is derived in `goals/math.ts` (pure, tested).

### The cycle (`fundCycle`)

```
dueDate = the target date, rolled forward a year at a time until it is today or later
since   = the previous due date (null in the first cycle)
```

The due day itself still belongs to the cycle: that is pay day. From the next day the fund starts over. `addMonthsClamped` with the ORIGINAL day as anchor keeps a 29 Feb fund on 29 Feb in leap years and on 28 Feb in between.

### Progress counts this cycle only

- Contributions dated AFTER `since` count. One made on or before the last due date paid for last year's bill.
- The starting amount counts only in the first cycle: it was money in hand when tracking began.
- A full fund is **ready**, not done (`done` stays false unless the goal is closed), because next year it starts again. The pace line says "Ready for 15 Mar 2027".

### This month's share

A plain "remaining / months left" changes as soon as you put money in this month, which makes "how much more this month?" hard to answer. So the summary also measures the month as if it had just begun:

```
monthlyShare   = (remaining + thisMonth) / monthsLeft
stillThisMonth = max(0, monthlyShare − thisMonth)
```

These fields (`thisMonth`, `monthlyShare`, `stillThisMonth`, `dueDate`, `repeating`) exist on every dated goal's summary. Only funds use them on screen for now.

`fundsPlan(summaries)` adds up the open funds: what they need a month and what is still to put aside this month. `selectFundsPlan(state, today)` memoizes it.

## On screen

- **Goals**: a "Yearly expenses" card above "Saving for": "Put aside ₹3,500 a month · ₹2,000 still this month" (or "this month is covered"), then each fund with its bar, pace and Add chip. Plain goals keep their card.
- **Home's goal card** and every pace line go through `describePace`, which now speaks fund: "₹3,000/month for 15 Mar 2027".

## Paying the bill

Paying the bill is an ordinary expense (insurance in Bills, say), from wherever the money is. If you kept the fund in a savings account (transfers tagged with the goal), pay from that account. That month's spending shows the bill. The fund's job was to have the money ready, not to hide the bill, and the Month review (lesson 42) will rightly show the spike. The next day the fund rolls to next year and starts at zero. Nothing to reset by hand.

## Testing

- `math.test.ts`: the cycle rolling forward, pay day in the cycle, a leap-day fund; only contributions after the last due date, without the starting amount; the starting amount in the first cycle; ready-not-done when full and done when closed; `fundsPlan` adding funds and leaving plain goals out. The old tests pin plain goals unchanged.
- `SinkingFunds.test.tsx` (RNTL, real store): the Goals screen shows the yearly card with this month's still-needed amount, ignoring last year's contribution, and keeps a plain goal apart; the form saves `repeatYearly` with its date.

## Self-test

1. Why does the due day still belong to the old cycle?
2. Why does the starting amount stop counting after the first due date?
3. `stillThisMonth` uses `(remaining + thisMonth) / monthsLeft`. What would go wrong with `remaining / monthsLeft − thisMonth`?
4. Why is a full fund "ready" rather than "reached"?
