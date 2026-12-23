# 37. Safe to spend, and the month-end forecast

The Spent tile answers "what did I spend?". On the 18th the question people actually ask is "how much can I still spend, today?". The **Safe to spend today** card on Home answers it, and underneath says where the month is heading at the current pace.

No new data, no Firebase change: everything comes from slices the app already has, joined by one selector and computed by one pure function.

## The arithmetic (`home/safeToSpend.ts`, pure, tested)

```
base       budget's living cap, if set
           else: income received + income rules still due
                 − set aside so far − savings rules still due
spent      living spending this month (lesson 21: savings are not spending)
bills      living bills from recurring rules due this month, not yet entered
daysLeft   days left in the month, TODAY INCLUDED

perDay     = floor((base − spent before today − bills) / daysLeft)
leftToday  = perDay − spent today
```

Decisions worth noticing:

- **Bills are already spoken for.** Rent on the 28th is subtracted on the 3rd, or the first three weeks would show money that is not really free. A bill counts while `dueDatesThrough` lists a date this month and `isEnteredForPeriod` finds no transaction with its `recurringId` (the same test Home's Upcoming list uses). The moment the entry exists, the bill leaves `bills` and shows up in `spent`: counted once, never twice. Paused rules and transfers are skipped.
- **Today comes out of today.** Lunch moves "left today" down; it does not quietly shrink tomorrow's share. That is why `perDay` uses spending BEFORE today.
- **Rounded down to whole rupees.** A safe number should never round up.
- **The budget wins over income.** If both exist, the user already said what the month may hold. Without a budget, income works, including salary still expected from an income rule; otherwise the card would say ₹0 until payday. With neither, `safeToSpend` returns `null` and Home shows a quiet "Set a monthly budget" prompt instead of an empty card.

## The forecast

```
everyday pace = spending WITHOUT a recurringId / days so far
projected     = round(spent + bills + pace × days after today)
margin        = base − projected
```

Recurring entries are left out of the pace because they are already in `bills` or `spent`; adding them to the pace would count the rent once a day. The forecast waits until day 7 (`FORECAST_FROM_DAY`): on the 2nd, one TV looks like a habit. It is shown in whole rupees, since "₹28,173.91" would claim a precision a guess does not have.

## Wiring

- `home/selectors.ts` → `selectSafeToSpend(state, today)` joins the budget, `selectSpendingForMonth`, `selectMonthIncome`, `selectMonthSetAside`, the rules and all transactions. `today` is an argument (the component reads the clock), so the selector stays pure and memoized.
- `SafeToSpendCard` only chooses words and colours. It takes Home's `money` formatter, so the eye on the balance card masks these amounts too. Going over is said in WORDS ("₹1,112 over today's share") as well as red: colour alone fails colour-blind users and screen readers.
- Home shows the card only once the budget slice has loaded (`selectBudgetLoading`); otherwise it would show the income basis for a moment and jump to the budget basis.
- Tap: the Budget screen when the base is the budget, Insights when it is income.

## Testing

- `safeToSpend.test.ts`: the daily share and today's part, a bill entered (leaves `bills`, leaves the pace), paused / transfer / next-month rules ignored, forecast and margin, no forecast before day 7, never a negative share, the income basis with savings still due, expected salary, and `null` with nothing to measure.
- `SafeToSpendCard.test.tsx` (RNTL): over-today in words, "Nothing left for this month", the forecast's waiting line, and the masked amounts.

## Self-test

1. A user pays rent (a remind-only rule) on the 20th. Which two numbers change, and why does the total not drop twice?
2. Why does `perDay` use spending before today rather than all spending so far?
3. What would the forecast say on the 3rd after one ₹40,000 purchase if `FORECAST_FROM_DAY` did not exist?
