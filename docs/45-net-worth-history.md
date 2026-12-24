# 45. Net worth history

Home shows net worth today. The question that matters over years is the direction: am I better off than six months ago? This lesson draws net worth at every month end, with nothing new stored.

## Worked out again, never snapshotted (`accounts/netWorthHistory.ts`, pure, tested)

The usual way to chart net worth is to save a snapshot every month. This app can do better, because every number behind net worth is already derived:

- An account balance is `opening + every movement up to a date` (lesson 15), so the balance at the end of ANY month can be computed again: `computeBalances(accounts, transactions dated ≤ D)`.
- A loan's remaining amount at a date is the same `accrue` walk Home uses today (lesson 29), stopped at D, with the payments up to D.

```
net worth at D = Σ account balances at D − owed on open loans at D + lent at D
D              = each month's last day; today for the running month
```

So fixing an old entry fixes the history too, which a stored snapshot never would. And the last point equals Home's net worth (`selectTotalNetWorth`): same accounts, same open loans, same date. A test pins that.

Choices worth knowing:

- **Where it starts.** The first month is that of the first entry or open loan. Earlier months would only repeat the opening balances, which describe the start of TRACKING, not those months.
- **Closed loans** are left out at every point, as Home leaves them out today. Including them in old months and not in the last one would make the line jump for no reason.
- **A loan before its start date** is not yet a debt.
- **A loan EMI** leaves the bank and lowers the loan by the same amount, so net worth does not move. The test checks that too.

`selectNetWorthHistory(state, today, months)` in `loans/selectors.ts` (it joins accounts, transactions and loans, like `selectTotalNetWorth` next to it). `months` is 12 or null for everything. The cost is one balance pass per month over the transactions: fine for years of entries, and memoized.

## A line, not bars (`components/charts/LineChart.tsx`)

Net worth is a level you move along, and it can sit below zero (a big loan). A bar from the baseline pointing down would read as spending. So this is the BarChart's sibling with the same idea: a SCALE turns a value into a pixel.

- `lineScale(values, height)` in `charts/scale.ts` (pure, tested) maps the data's own min..max to the plot, highest at the top, padded so the stroke is not clipped. A flat line sits in the middle. `zeroY` is where 0 falls when the line crosses it, drawn dashed.
- A dot per month, red below zero, a bigger one on the tapped month. One tap handler for the whole chart, like BarChart. The card header shows "November 2026 · -₹5,000.00".
- Labels on every month up to six, then every other month, so twelve short names do not collide. `chart.line` is the new theme token.

## The screen (`NetWorth`, from Accounts › "Net worth history")

The hero shows net worth now and the change over the range ("−₹20,000 in 2 months"). Below it: a 12 months / All switch, the chart card, then each month end as a row with "Accounts ₹X · loans −₹Y", the net worth, and the change from the month before. A note says how the history is computed.

## Testing

- `netWorthHistory.test.ts`: month ends from the entries starting at the first one; a card charge and a loan lowering net worth; an EMI that does not move it; the range limit; money lent with interest accrued to the date; closed loans left out; empty without entries.
- `scale.test.ts`: `lineScale` top and bottom, zero crossing, flat line.
- `NetWorthScreen.test.tsx` (RNTL, real store): the last point equals `selectTotalNetWorth`; the hero change and the month rows; the All switch.

## Self-test

1. What does recomputing each month end give you that a monthly snapshot cannot?
2. Why does the history start at the first entry and not at the account's opening?
3. Why does an EMI payment leave net worth unchanged?
4. Why is net worth drawn as a line while daily spending is drawn as bars?
