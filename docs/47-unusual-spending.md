# 47. Unusual spending

A budget cap (lesson 10) warns at 80% of a number you chose. The month review (lesson 42) tells you on the 1st what went up, after the month is over. Neither catches "food is running far ahead of normal" on the 18th, while there is still time to slow down. This lesson measures each month against your own past and says so when something stands out.

## Against your own past (`dashboard/anomalies.ts`, pure, tested)

`findAnomalies(spending, today)` takes `selectAllSpending`: living spending only (no savings, no settle-ups), with split bills at your share. It finds two kinds.

**Pace: a category running ahead.** Spending in a category so far this month, against the average of the last `LOOKBACK_MONTHS` (3) **up to the same day of the month**. On the 18th, October's figure is its 1st–18th, not its whole month, or every month would look cheap early on. The 31st clamps to a short month's last day.

```
unusual = spent ≥ usual × PACE_RATIO (1.4)  AND  spent − usual ≥ PACE_MIN_EXTRA (₹500)
```

Guards against noise:
- Nothing before the `PACE_FROM_DAY` (5th): one shopping trip on the 2nd is "the whole month".
- Only months already tracked count. A month before your first entry is not "₹0 usual".
- A category whose usual is under ₹100 (new or rare) is skipped: there is nothing to be unusual against.

**Big: one entry far above normal.** An entry from the last `BIG_RECENT_DAYS` (7), at least `BIG_MIN_AMOUNT` (₹2,000), and at least `BIG_RATIO` (3×) the category's typical amount. Typical is the **median** of that category's entries in the `BIG_WINDOW_DAYS` (90) before it, with at least `BIG_MIN_SAMPLES` (5). A median, not an average, so one old splurge does not raise the bar for the next.

Findings come out sorted by the rupees involved: the extra spent for pace, the amount above typical for a big entry. Each has a stable `key` (`pace|month|category`, `big|entryId`) for the alert below. `selectSpendingAnomalies(state, today)` memoizes the result.

## The bell, only for what is new (`dashboard/useSpendingAlerts.ts`)

This uses the same pattern as `useBudgetAlerts`: a side effect of state that reacts to transitions.

- Wait for `succeeded`. A `cached` list (lesson 23) followed by the server's list would look like news.
- The first full picture of a ledger is remembered silently, so opening the app never replays old findings.
- After that, every finding whose key has not been seen raises ONE in-app notification (the bell) and a system notification. Seen keys accumulate, so a finding that drops out and comes back is not news twice.
- The picture is tagged with the ledger uid (audit M6): another household's spending is not "new".
- No dialog: it is a heads-up, not something to decide now.

`dashboard/anomalyText.ts` holds the words, shared by the bell and the card.

## On Insights

In the month view of the CURRENT month, an "Unusual this month" card sits under the budget banner. A pace row shows the category, "₹5,000 so far · usually ₹3,000 by now" and "+67%". A big row shows the entry, "Food & drinks · usually about ₹400" and its amount. A pace row opens the category's entries for the month; a big row opens the entry.

## Testing

- `anomalies.test.ts`: pace above the same-day average; quiet under 40%, under ₹500 extra and before the 5th; only tracked months averaged; a new category ignored; a big recent entry; old, small and thin-history entries ignored. Each test filters to its own kind, because the same data can rightly trip the other.
- `SpendingAlerts.test.tsx` (RNTL, real store): the first picture is silent, a new finding rings the bell once, the same finding again does not; Insights lists the finding and opens the category.

## Self-test

1. Why compare with the same days of earlier months instead of their whole months?
2. Why a median for "typical" and not an average?
3. Why is the first picture after opening the app remembered silently?
4. A category is new this month and already ₹8,000. Why is that not flagged, and is that the right call?
