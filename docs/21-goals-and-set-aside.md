# 21 · Savings goals, and money set aside is not money spent

Files covered: `src/features/expenses/cashFlow.ts`, the spending/set-aside split in `src/features/expenses/selectors.ts`, `src/features/goals/` (types, `math.ts`, service, slice, selectors, loader, `GoalPicker`, `GoalProgressRow`, two screens), `goalId` on transactions and rules, the Goals card on Home, the rebuilt `CashFlowCard`

## What this lesson adds

Two things that belong together.

**Set-aside semantics.** Until now an ₹8,000 SIP was an "expense" like groceries: it pushed the month's spending up, ate into the budget cap and made "Saved" look worse than reality. From this lesson the two built-in categories *Savings* and *Investment* are **set aside**: still expenses in the ledger (they do leave your bank account), but excluded from spending totals, budget lines and the spending charts, and shown as their own number.

**Goals.** Settings → **Savings goals**: a target (₹1,00,000), an optional date, what you already have, an icon and a colour. Tag any savings or investment entry (or a transfer into a savings account) with a goal and its bar moves. With a date, the app says "₹12,333/month to reach it by June 2027".

## The cash flow, in one pure function

```ts
// src/features/expenses/cashFlow.ts
export function toCashFlow(income: number, spent: number, setAside: number): CashFlow {
  const saved = income - spent;                 // what did not go on living
  return {
    income, spent, setAside, saved,
    left: saved - setAside,                     // after the SIP and the savings transfer
    savingsRate: income > 0 ? Math.round((saved / income) * 100) : null,
  };
}
```

Three inputs, five outputs, no Redux. The selector layer only wires it up:

```ts
export const selectMonthCashFlow = createSelector(
  [selectMonthIncome, selectMonthTotal, selectMonthSetAside],
  toCashFlow,
);
```

Words matter here, so the UI uses them consistently:

| Word | Means | Where |
| --- | --- | --- |
| **Spent** | living expenses: every expense whose category is not set-aside | Home hero, Cash flow card, list summary, budget "Living expenses" line, charts |
| **Set aside** | expenses in `SET_ASIDE_CATEGORIES` (savings, investment) | Savings & investments card, the green bar segment |
| **Saved** | income − spent | the big "Saved" stat, the savings rate |
| **Left** | saved − set aside | "Left after setting aside"; negative means the SIP was funded from a previous month |

`selectMonthTotal` and `selectYearTotal` kept their names but now return living spending; the new `selectMonthSetAside` / `selectYearSetAside` hold the rest. Every screen that used `selectMonthTotal` for "how much did I spend" got the new meaning for free, which is the point of putting the rule in one selector instead of filtering in each screen.

With the user's own numbers: salary ₹43,792 in, ₹26,419 on living, ₹8,000 SIP → **Saved ₹17,373 (40%)**, of which **₹8,000 set aside** and **₹9,373 left**. Before this lesson the same month read "Spent ₹34,419, Saved ₹9,373 (21%)": true in a bank-statement sense, misleading in every other.

## Goals are a target plus a tag

The data model follows lesson 19 exactly. A goal document holds only what the user typed:

```ts
interface GoalInput {
  title: string;
  targetAmount: number;
  targetDate: string | null;   // "whenever" is allowed
  startingAmount: number;      // already saved before tracking began
  icon: IoniconName; color: string; note: string;
  closed: boolean;             // reached or dropped; hidden from pickers
}
```

Progress is **derived**: every transaction with `goalId` is a contribution. `summarizeGoal(goal, contributions, today)` in `goals/math.ts` returns saved, remaining, percent, months left and the monthly amount needed; it is pure and tested (`math.test.ts`), including the "target date is this month" edge, which paces against one month instead of dividing by zero.

Why a tag and not a "contribute" button that writes a special record? Because the money already has a record. The SIP is an investment expense from the bank account; the emergency-fund top-up is a transfer from salary account to savings account. Tagging that record keeps one source of truth: delete the transaction and the goal moves back, delete the goal and the entry remains an ordinary savings line (the service comment says so, and the delete dialog tells the user).

## Where the picker appears

`GoalPicker` is a chip strip like `AccountPicker`. Both forms show it only when the entry can be money set aside:

```ts
const isSetAside = (kind === 'expense' && SET_ASIDE_CATEGORIES.has(expenseCategory)) || kind === 'transfer';
// ...
goalId: isSetAside ? goalId : null,
```

Flip a tagged SIP to the *Food* category and the tag is dropped on save, so a goal can never be fed by lunch. The recurring form has the same line: a monthly SIP rule tagged with "Bike" makes every generated entry a contribution, with no extra code in the processor beyond copying `rule.goalId` (lesson 18 already copied `loanId` the same way). "Repeat this monthly" forwards the tag in the prefill.

## Home

The hero's three stats are now **In / Spent / Saved**. The *Savings & investments* card shows set aside this month and this year (`selectYearCashFlow`), and "Left after setting aside" with the savings rate. A new *Goals* card lists the first three open goals with their bars; it is the same `GoalProgressRow` the Goals screen uses, which is lesson 16's composition rule again.

## Data tools

A *Savings goals* tick in Settings → Data tools, with its own thunk (`deleteAllGoals`) and one reducer case in the goals slice, exactly like loans in lesson 20.

## Firestore

```
match /users/{userId}/goals/{goalId} {
  allow read, write: if isOwner(userId);
}
```

Republish the rules after adding this block; without it every goal save fails with "permission denied".

## Try it

1. Settings → Savings goals → Add goal: *Emergency fund*, ₹1,00,000, by a date six months out, already saved ₹20,000.
2. Open your SIP recurring rule, pick the goal under *Towards a goal*, save. The next generated entry shows the ⚑ mark in the list.
3. Add a transfer from your salary account to a savings account and tag it too.
4. Home: the Goals card bar moves; the hero's "Spent" no longer includes the SIP; Budget's first line reads *Living expenses*.
5. Edit the goal and tick *Closed*: it leaves the picker and the Home card, stays on the Goals screen under "Reached or closed".

## Exercises

- Add a `targetAmount` reached notification: in `useGoalsLoader` (or a new `useGoalAlerts`) compare each summary's `done` with the previous render and `dispatch(notificationAdded(...))` once. Keep the "once" bookkeeping in the slice, like budget alerts.
- Show a goal's contribution history: a `GoalDetail` screen listing `selectContributionsByGoal.get(id)` with the existing `ExpenseItem`.
- Let the user choose which categories count as set aside (a `settings/categories` field), replacing the constant `SET_ASIDE_CATEGORIES` with a selector.
