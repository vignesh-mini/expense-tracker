# 41. Credit card cycles

A credit card's balance tells you how much you owe. It does not tell you what you have to pay, or by when. The bank answers that in its statement: on the statement day it closes the cycle and prints an amount, and that amount is due a couple of weeks later. Anything you spend after the statement goes on the next bill. This lesson teaches the app the same three dates.

```
   statement 25 Nov            due 14 Dec        statement 25 Dec
 ───────┼──────────────────────────┼──────────────────────┼──────
  spends up to here → this bill     spends from 26 Nov → the next bill
```

## Three optional fields on a card

`Account` gains `statementDay`, `dueDay` (1–31) and `creditLimit`, all OPTIONAL. That makes it an additive change like `lastDigits` (lesson 40): older documents have none, `accountsService.toAccount` reads anything odd as `null`, and a card without them simply shows no cycle. The form shows a "Billing (optional)" section for cards only, and writes `null` (not nothing) for a bank account, so turning a card into a bank account clears the days.

A statement day of 31 closes on the last day of a shorter month (28 Feb, 30 Apr). The due date is "the first due day after the statement": statement 25 Dec with due day 14 → 14 Jan; statement 2 Dec with due day 22 → 22 Dec.

## Derived, never stored (`accounts/cardCycle.ts`, pure, tested)

`cardCycle(account, transactions, today)` makes one pass over the card's movements, each tagged:

| Movement | Tag | Signed amount |
| --- | --- | --- |
| An expense on the card, a transfer OUT of it (a cash withdrawal) | charge | − |
| Income on the card (a refund, cashback) | refund | + |
| A transfer INTO the card (a bill payment) | payment | + |

From those, with the balance at a date being `opening + movements up to that date`:

```
statement amount = what the card owed at the end of the statement day
paid             = refunds + payments after the statement day
still to pay     = statement − paid, never below 0, never above what is owed now
this cycle       = charges − refunds since the statement (payments do not lower it)
```

Because it is the same arithmetic as the balance (lesson 15), a bill paid in any way (the Pay button, a typed transfer, an entry from a bank SMS) counts at once, an unpaid old bill rolls into the next statement on its own, and nothing about a cycle is ever stored. Split bills count in full here: `selectAllTransactions` keeps the whole amount, because the whole amount went on the card (lesson 38).

`status` is `none` (the statement owed nothing), `paid`, `due` or `overdue`. `isBillDueSoon` (due within `DUE_SOON_DAYS` = 5, or overdue) decides what Home shows.

## Where it shows

- `selectCardCycles(state, today)` in `accounts/selectors.ts`, with `today` as an argument like `selectSafeToSpend`. `selectCardBillsDueSoon` sorts the urgent ones, soonest first.
- **Accounts**: a card's row says "Bill ₹3,000 · due in 9 days", and tapping a card opens the new `CardDetail` route instead of the edit form (Edit moves to that screen's header). The Pay chip now pays the statement still due when there is one, else everything owed.
- **CardDetail**: owed now and the limit bar on the hero, the bill with its state badge and **Pay bill** (`payAmount` = what is still due), this cycle's spending with the days until the next statement, and every entry since the statement. Without a statement day it asks for the billing days instead.
- **Home**: one tinted strip per bill due soon (sand, peach within 3 days or overdue), above the Getting-started card; tapping opens the card.
- `components/billState.ts` picks the words and tint once for all three screens.

## Reminders

`cardReminders(cards, today)` (pure) wants two OS reminders per unpaid bill: `CARD_REMIND_DAYS_BEFORE` (3) days before the due date and on the day, at the reminder hour. They are scheduled in `useRecurringProcessor`'s existing loop, NOT in an effect of their own: that loop starts with cancel-all (lesson 18), so a second effect's reminders would be wiped whenever the rules changed.

The effect depends on `cardKey`, the reminders as a JSON string. Most new transactions change no bill, so the string stays equal and the reminders are not rebuilt on every entry. Paying the bill changes it, and the rebuilt set has no reminders for that card. The words come from `currentStrings()` because the effect runs outside render.

## Testing

- `cardCycle.test.ts`: statement and due dates (the 31st in February, a leap year, a due day before or after the statement day); the statement-day spend on this bill and the next day's on the next; part payments; overdue; refunds; a payment larger than the bill; an unpaid bill rolling over; no details, no cycle; a cash withdrawal; the reminder days.
- `CardDetailScreen.test.tsx` (RNTL, real store): the screen shows the statement still due, this cycle's entries only, and Pay passes exactly that amount; without billing days it offers to add them; the form saves the days and limit and refuses day 35. Only the service and `todayISO` are mocked.

## Self-test

1. Why is the statement amount "what was owed at the end of the statement day" rather than "the charges in the last cycle"?
2. A refund arrives after the statement. Why does it lower both the bill and this cycle?
3. Why would a separate `useEffect` for card reminders lose them?
4. Why does the effect depend on a JSON string instead of the `cards` array?
