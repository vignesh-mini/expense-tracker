# 54. Investments

Lesson 21 kept savings and investments apart from spending: a SIP is money **set aside**, not spent. But the money still left an account, and net worth never saw it again. Ten years of SIPs looked like ten years of money gone. This lesson gives the app a place for what you own and what it is worth, and puts that back into net worth.

## A new collection: `users/{uid}/holdings`

A **holding** is one thing you invest in: a mutual fund, shares, gold, an FD, PPF, NPS or EPF (`HOLDING_TYPES`). It stores its name, type, what was already in it when tracking began (`startingInvested`), what it is worth now (`currentValue`, typed by you), the date of that value (`valueDate`) and `closed` (sold or matured).

It is a collection of its own, like goals (lesson 21), and takes the same path through the app:

| Piece | Where |
| --- | --- |
| Rules | `match /users/{userId}/holdings/{holdingId}`: `canUse`, the same as goals; a new rules test (owner, member, stranger). **Republish the rules** (`npm run rules:deploy` or paste the file in the console) before using a build with this lesson, or the list fails with "permission denied" and the danger strip shows it. |
| Service | `investmentsService.ts`, the only importer of `firebase/firestore` here: `subscribeHoldings`, add, update, delete; reads defensively. |
| Slice | `investmentsSlice.ts` (`state.holdings`): two writers (`liveReceived`, `cacheRestored`); thunks only toggle `saving`; reset on sign-out and ledger switch. |
| Live data | `useHoldingsLoader` in AppTabs (`useLiveData`, lesson 23); `selectAnyLiveError` includes it. |
| Offline cache | `CachedData.holdings`. An older cache without it decodes as `[]`, like `hiddenCategories`. |
| Backup | `holdings` is in `BACKUP_COLLECTIONS`, so planRestore and restore handle it. It is an `OPTIONAL_LISTS` entry: a file from before this lesson reads as "no holdings" instead of being refused. |
| Account deletion | `holdings` added to `USER_COLLECTIONS` (lesson 31). |
| Privacy policy | Investments are listed among the financial records you enter. |

## What went in is derived (`investments/math.ts`, pure, tested)

Transactions gain an OPTIONAL `holdingId`. The form's **Investment** picker (`HoldingPicker`) appears in two cases:
- an **investment or savings expense**: money IN (the SIP, the deposit);
- **interest or other income**: money OUT (a redemption, a dividend).

It never appears on a transfer. A transfer into a tracked account already counts in that account, and also counting it in a holding would count it twice.

```
invested  = startingInvested + tagged expenses (your share)
withdrawn = tagged income
gain      = value now + withdrawn − invested
```

The gain counts what was taken out, so selling half at a profit does not read as a loss. It is an absolute gain with a percentage of what went in, not an annual rate. An XIRR needs every flow precisely, and a confident wrong "23% a year" is worse than "₹6,000 up, 10%".

A value typed more than `STALE_AFTER_DAYS` (31) ago is **stale**: the row says "Update value" and the list counts them. No free source knows every Indian fund, share and FD, and the app talks to nothing but Firebase, so the value is yours to type. The holding form stamps today on a changed value and keeps the old date otherwise.

`portfolio(summaries)` adds up the open holdings: invested, value, gain and the mix by type. `selectHoldingSummaries` and `selectPortfolio` (with `today`) memoize them over `selectEntriesByHolding`.

## Net worth includes investments

`selectTotalNetWorth` (Home) is now accounts − owed + lent + **the open holdings' value**. An investment expense lowered an account and the holding carries the money back, at market value.

The history (lesson 45) must still end on Home's number, and old market values were never typed. So `netWorthHistory` takes the holdings optionally: past month ends count them **at cost** (`holdingsAtCost`: starting amount + money in − money out up to that date, from when the holding was added), and the current month uses the typed value. A SIP month moves money from the bank into the fund and leaves the line flat, and a test pins that.

## Screens

- **Investments** (Settings › Money): the hero shows "worth ₹66,000", "₹60,000 put in · +₹6,000 (+10%)" and a bar of the mix. Below: a sand note for stale values, the mix by type, each holding (value, gain %, "Update value" badge), sold or matured ones at the bottom, and a note on counting money once. Add is in the header.
- **Add / edit investment**: when editing, a summary at the top (put in, taken out, gain, "value as of"). Then name, type chips, worth now, already invested, "Sold or matured", Save. **Add money** opens an investment expense already tagged (`AddEditExpense` `holdingId` param), then Delete. The tagged entries are at the bottom.

Settings' route rows now open through one typed `openRoute`. With 40+ no-param routes, TypeScript stopped matching the union against `navigate()`'s overloads, though each one fits.

## Testing

- `math.test.ts`: invested, withdrawn and gain with a redemption, the entry order; stale after a month, no percentage with nothing in; the portfolio and its mix without closed holdings; at-cost values over time; the history at cost then at today's value, flat across a SIP.
- `InvestmentScreens.test.tsx` (RNTL, real store): the hero's value, invested and gain; net worth including the fund; a new value saved with today's date; "Add money" saving a tagged investment expense.
- `backup.test.ts` and `cacheCodec.test.ts`: an older backup or cache without holdings still loads, while a missing required list is still refused.
- `rules-tests`: holdings open to owner and member, never a stranger (12/12 against the emulator).

## Self-test

1. Why is the Investment picker never offered on a transfer?
2. Why does the gain add back what was withdrawn?
3. Why are past months in the net worth history counted at cost, and what would break if they used today's value?
4. Name every place a new collection under `users/{uid}` has to be added, and what goes wrong if one is missed.
