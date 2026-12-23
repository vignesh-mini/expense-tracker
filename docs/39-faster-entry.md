# 39. Faster entry

A budget is only as good as the entries behind it, and entries stop when entering is slow. The features since lesson 37 (Safe to spend, the forecast, splits) all assume the month is fully logged. This lesson makes logging cheaper.

## Quick picks: "You often add"

Most entries repeat: tea ₹20, petrol ₹500, the same auto fare. A NEW expense or income now opens with a row of chips for the entries you make often; one tap fills the name, amount, category and account. It never saves: you can still change the day or anything else, and Save stays a deliberate tap.

### Derived, not stored (`expenses/quickPicks.ts`, pure, tested)

```
same entry  = same kind + same name (personKey: trimmed, lower-case) + same category + same amount
a habit     = at least PICK_MIN_COUNT (2) times in the last PICK_WINDOW_DAYS (90)
order       = most often, then most recent, then name; at most PICK_LIMIT (6)
```

No "favourites" list to manage. A habit that changes (petrol now ₹600) appears by itself once it repeats, and an old one drops out of the 90-day window. The latest spelling and the latest ACCOUNT win, because that is what the user does now.

Left out on purpose: entries made by a recurring rule (Home already reminds you of those), loan payments, goal contributions, split bills and pay-backs. Each carries a link (`loanId`, `goalId`, `split`, `settledWith`) that a one-tap copy would either lose or duplicate wrongly. Transfers are skipped too.

The amount is part of the key. "Tea ₹20" and "Tea ₹25" are two habits, not one with an average, because an average fills in an amount you never paid.

### On the form

- `selectQuickPicks(state, kind, today)` in `expenses/selectors.ts`, memoized on the transactions, the kind and the date.
- Shown only for a new PLAIN entry. A loan payment, a rule's entry, a card bill or a goal's "Add money" opens with its own values, and an edit already has them.
- Shown until an amount is typed, then hidden, so six chips never push the real fields under the keyboard. The row scrolls sideways for the same reason.
- `applyPick` skips an account that was deleted since; the form keeps its default.

## Testing

- `quickPicks.test.ts`: two times makes a habit and one does not; the window edge (computed from `PICK_WINDOW_DAYS`, not a hard-coded date); amount and category split habits; linked entries and the other kind are left out; order and limit.
- `QuickPicks.form.test.tsx` (RNTL, the real form): a chip fills the amount and name and disappears, nothing is written, and Save writes the pick's title, amount, category and account. Only `addExpense` in the service is mocked.

## Self-test

1. Why is the amount part of a pick's key instead of averaging the amounts?
2. Why are split bills left out of the picks?
3. What would go wrong if the chips stayed visible after an amount was typed?
