# 18 · Recurring transactions and reminders

Files covered: `src/features/recurring/*`, `src/services/notifications.ts`, `src/features/expenses/types.ts` (`recurringId`), `src/features/expenses/expensesSlice.ts`, `src/features/home/screens/HomeScreen.tsx`, `firestore.rules`

## What this lesson adds

Settings → **Recurring & reminders**. A rule is a transaction template plus a schedule: "Rent, ₹12,000, expense, Bills, from my bank, monthly from the 1st, remind me 2 days before". From then on:

- On each due date the app **creates the transaction** itself (marked ↻ in the list). If the phone was off for two months, it catches up with exactly two entries.
- A few days before each due date you get a **reminder**: an OS notification even if the app is closed, a tray entry behind the bell, and an "Upcoming" card on Home listing everything due in the next 7 days.
- Rules can be paused, given an end date, edited and deleted. Deleting a rule leaves the transactions it already created; they are real history.

Before you run it: `firestore.rules` gained `users/{uid}/recurring`. Republish, or saving a rule fails with permission-denied.

## A template plus a schedule

```ts
interface RecurringRule {
  kind, title, amount, category, note, accountId, toAccountId;   // the template
  frequency: 'weekly' | 'monthly' | 'yearly';                      // the schedule
  startDate: string; endDate: string | null; remindDaysBefore: number; paused: boolean;
  lastGeneratedDate: string | null;   // bookkeeping: the latest due date already turned into a transaction
  lastReminderDate: string | null;    // bookkeeping: the due date the last reminder was for
}
```

The two bookkeeping fields are what make the feature **idempotent**: running the processor ten times a day produces the same result as running it once. Every transaction a rule creates also carries `recurringId`, so the planner can see what already exists even if the bookkeeping write failed.

## The maths is pure

`schedule.ts` has no clock and no store. `today` is a parameter. That is why `schedule.test.ts` can pin down the awkward cases in a few lines:

- **31 January + 1 month.** `addMonthsClamped` keeps the original day as the anchor: 31 Jan → 28 Feb → 31 Mar. A naive "add one month to the last date" would drift to the 28th forever.
- **Catching up.** `dueDatesThrough(rule, today)` lists every due date up to today that is after `lastGeneratedDate`.
- **Reminding once.** A reminder is planned when the next due date is within `remindDaysBefore` days and `lastReminderDate` is not that date.

`planProcessing(rules, transactions, today)` turns all of that into a plan: which transactions to create, which reminders to send. It is called from a `useMemo` on every relevant change, which is cheap because it only reads arrays already in memory.

## The processor: a side effect of state

`useRecurringProcessor` is the third hook built on the pattern from lesson 10 (`useBudgetAlerts`) and lesson 16 (`useNotificationsSync`): watch derived state, act when it says so.

1. Rules and transactions are loaded → `planProcessing` runs.
2. If the plan is non-empty and nothing is in flight, `processRecurring(plan)` is dispatched.
3. The thunk writes the new transactions in one batch, then advances the rules' bookkeeping in another, then posts the reminders. Transactions first, bookkeeping second: if the app dies in between, the next run finds the transactions already there (by `recurringId` + date) and only advances the bookkeeping.
4. `expensesSlice` listens for `processRecurring.fulfilled` and adds the new rows, the same cross-slice reaction it already had for sign-out. The rules update, the plan becomes empty, the effect goes quiet.

A ref remembers the last plan attempted so a failing write does not retry on every render.

## Reminders that work with the app closed

`scheduleReminder(title, body, at)` uses a `date` trigger: the OS delivers it at that moment whether or not the app is running. Rather than tracking notification ids, the hook **cancels all scheduled notifications and re-creates one per active rule** whenever rules change. Idempotent again, and a paused or deleted rule loses its reminder automatically. Budget alerts are unaffected because they are sent immediately, never scheduled.

Expo Go on Android supports local scheduled notifications; only remote push needs a development build (lesson 10).

## Reuse, not copy

The rule form is built from the transaction form's parts, not from the transaction form: `CategoryGrid` moved out into its own component so both can use it, and `AccountPicker`, `DateField` (with a new `allowFuture` flag, because a schedule starts ahead) and `Segmented` were already shared. The rule form is different enough (no single date, an end date, a lead time) that sharing the whole screen would have meant a screen full of `if (isRule)`.

## Self-test

1. Set a rule's start date three months ago and save. How many transactions appear, and which field stops it happening again on the next launch?
2. Delete the `recurringId` check from `planProcessing`. Describe a sequence of events that now produces a duplicate rent entry.
3. Why does the hook cancel *all* scheduled notifications instead of only the ones for the rule that changed?
4. A yearly rule starts on 29 February 2028. When is its second due date?

## Added in lesson 21: remind-only rules

Some payments have no fixed date: a gold chit paid "some time this month", a hand loan instalment, the maid's salary. An automatic rule would enter them on the wrong day and the real payment would be a duplicate. A rule can now be **"Remind only: I enter it myself"** (`mode: 'manual'`, default `'auto'`, older documents without the field are automatic).

What changes for a manual rule:

- `planProcessing` creates nothing for it; the reminder still goes on the due day (or N days before), and is skipped when this period's entry already exists (`isEnteredForPeriod`).
- Home's Upcoming card is about **this period's** due date (`currentDue`), which may already be past: the row says "this month · not entered yet" with an **Add** button until an entry appears, then "entered this month ✓". A period is the calendar month, the calendar year, or three days either side of a weekly due (`isSamePeriod`).
- The Add button opens the transaction form prefilled from the rule's template (`AddEditExpense` with `ruleId`), dated today, and the saved entry carries `recurringId`, `loanId` and `goalId` exactly as an automatic entry would. That tag is how "entered" is detected, so a chit entry tagged this way also feeds its goal.

All of it is pure maths in `schedule.ts` with tests; the slice, selector and screens only read the mode.
