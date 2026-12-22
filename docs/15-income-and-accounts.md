# 15 · Income and accounts

Files covered: `src/features/expenses/types.ts`, `src/features/expenses/categories.ts`, `src/features/expenses/selectors.ts`, `src/features/expenses/screens/AddEditExpenseScreen.tsx`, `src/features/accounts/*`, `src/features/dashboard/components/CashFlowCard.tsx`, `src/features/dashboard/components/AccountsCard.tsx`, `firestore.rules`

## What this lesson adds

The app stops being only an expense tracker.

- **Three kinds of transaction.** The form has an Expense / Income / Transfer switch. Income picks a source (salary, business, freelance, ...) instead of a spending category; a transfer picks two accounts.
- **Accounts.** Settings → Accounts: Cash, bank, credit card, UPI wallet, each with an opening balance. Every transaction can say which account it touched. Balances and net worth are derived.
- **Cash flow on the dashboard.** In, Out, Saved (or Overspent), the savings rate, a bar that splits income into spent and saved, an Income sources breakdown, and an Accounts card.
- **The list shows everything.** Income rows are green with a "+", transfers show "From → To", day headers keep spent and received apart, and a kind filter (All / Spent / Income / Transfers) sits under the search box.

Before you run it: `firestore.rules` gained a path for `users/{uid}/accounts`. Republish the rules in the console or every account save fails with permission-denied.

## The schema change that needed no migration

The old record was an expense. The new one is a transaction:

```ts
export interface TransactionInput {
  kind: 'expense' | 'income' | 'transfer';
  title: string;
  amount: number;
  category: ExpenseCategory; // expense category, income source, or 'transfer'
  date: string;
  note: string;
  accountId: string | null; // where the money left (or entered, for income)
  toAccountId: string | null; // transfers only
}
```

Every existing document in Firestore lacks `kind`, `accountId` and `toAccountId`. Nothing was rewritten. The service's converter fills the gaps:

```ts
kind: toKind(data.kind),                                          // unknown or missing -> 'expense'
accountId: typeof data.accountId === 'string' ? data.accountId : null,
```

This is the cheapest kind of schema change there is: **additive, with defaults**. A document written by last week's app is still valid today. The rules for keeping it that way are worth memorising:

1. Only add fields; never change the meaning of an existing one.
2. Every new field has a default the converter can apply when it is missing.
3. Old values stay valid. The `vegetables` key is still `vegetables` even though its label changed.

The folder, slice and collection are still called `expenses`. That is history, not design. Renaming a collection means copying every document, and the only thing it would buy is a nicer name. It is exercise material, not lesson material.

## One list, three meanings

With kinds in the store, "total" is ambiguous. The selectors resolve that once, at the base:

```ts
export const selectAllTransactions = ...sorted, every kind...
export const selectAllExpenses = createSelector([selectAllTransactions], (items) => items.filter((i) => i.kind === 'expense'));
export const selectAllIncome    = createSelector([selectAllTransactions], (items) => items.filter((i) => i.kind === 'income'));
```

Everything that existed before (`selectMonthTotal`, the daily chart, the category breakdown, budget lines) derives from `selectAllExpenses`, so it still means _spending_ and the budget alerts did not change at all. New selectors build on the income slice, and `selectMonthCashFlow` joins the two:

```ts
{ income, spent, net: income - spent, savingsRate: income > 0 ? round(net / income * 100) : null }
```

> Lesson 21 replaces `net` with `saved` (income − living expenses) and adds `setAside` and `left`: savings and investments are no longer counted as spending. See `expenses/cashFlow.ts`.

`savingsRate` is `null`, not `0`, when there is no income. "You saved 0%" and "there is nothing to measure against" are different sentences, and the card says the second one.

The list screen is the one place that wants every kind, so it reads `selectTransactionsForMonth`. Its day groups carry `total` (spent) and `income` separately rather than a net figure; a day with ₹50,000 salary and ₹300 tea should not read as "+₹49,700".

## Balances are derived, like everything else

An account document stores three things: a name, a type and an **opening balance**. No running balance. `selectAccountBalances` starts each account at its opening balance and replays every transaction that names it:

| kind     | account  | toAccount |
| -------- | -------- | --------- |
| expense  | − amount |           |
| income   | + amount |           |
| transfer | − amount | + amount  |

That is the same "derive, don't store" rule as lesson 07, and it has the same payoff: edit or delete any transaction and every balance is right on the next render, with no reconciliation code anywhere. Net worth is the sum of balances. A credit card's balance goes negative as you spend on it, so it subtracts itself from net worth without a special case; the UI just labels it "owed".

Accounts are a sub-collection (one document each) while custom categories are an array in one document (lesson 13). The difference: accounts are referenced by id from thousands of transactions and edited one at a time; categories are few and always loaded together. Pick the shape by how the data is used, not by habit.

## The form grows without forking

`AddEditExpenseScreen` did not become three screens. The kind is state, and the JSX asks `kind === 'expense' ?` for the parts that differ: the category grid, the income source grid, the second account picker. The strings that differ live in one `COPY` table instead of ternaries scattered through the markup, and the header title follows the kind through `navigation.setOptions`.

Two small things to notice:

- There is one category state **per kind**, so flipping Expense → Income → Expense keeps the category you had picked.
- A transfer's title is optional and defaults to "Transfer"; validation only insists on what that kind actually needs (two different accounts).

## Self-test

1. Delete the `toKind` default and load the app with your existing data. What breaks first?
2. Why does the list's day header show spent and received as two numbers instead of their difference?
3. Record a transfer from Bank to Cash, then look at the cash-flow card. Why did neither In nor Out change?
4. A user deletes an account that 40 transactions point to. What does the row show, and where would "reassign them to another account" live?

## Credit cards get their own row (added in lesson 28)

The first build on a real phone made one thing obvious on the transaction form: "Paid from" listed every account in one strip, and a credit card looked exactly like a bank account. `AccountPicker` now draws two strips: the accounts that hold money, and underneath, labelled "Credit cards", the ones that hold money you owe (`isLiability`, the same test the Accounts screen uses to show a card's balance as owed). Each strip ends with an add chip; the cards' chip navigates to `AddEditAccount` with `{ type: 'card' }`, a new optional route param that preselects the type tile. Nothing changed in the data: a card is still an account, spending from it is still an expense, and paying the bill is still a transfer from the bank into the card.

## Later: "Paid from" is tabs plus a per-kind dropdown

`AccountPicker` shows a row of equal-width TABS (None, Cash, Bank, Card, UPI; icon over a short label, so all five fit with no sideways scroll) and under it a DROPDOWN holding only the active kind's accounts, ending with "Add bank account" (or card, wallet). A kind with one account is selected on the tab tap; with several, the dropdown opens and a tap picks and closes it. Cash with no cash account creates a "Cash" account (opening 0); Cash with one account shows no dropdown. The active tab is derived from the selected account (no effect). Two earlier versions showed every account at once (scrolling chip strips, then one grouped list) and were cut off or too long on a phone. Every form keeps the same props, so the expense, recurring, loan, add-many and import screens all changed at once.

## Later: Set balances and Pay card bill

**Set balances** (`accounts/screens/SetBalancesScreen.tsx`, from the Accounts screen and Home's "below zero" chip) asks "what does your bank app say right now?" instead of "what was your opening balance?", because people know the first and almost never the second. `openingForBalance(row, target)` in `balances.ts` (pure, tested) inverts the balance formula: `opening = target − inflow + outflow`; the transactions are untouched, only the starting point moves. Cards ask for what is OWED (positive, as a statement prints it). The `setCurrentBalances` thunk reads every transaction to do this, so it calls `requireSynced` on both accounts and transactions, then writes all openings in ONE batch (`setOpeningBalances`) so net worth never shows a half-corrected mix. Blank fields are left alone.

**Pay card bill**: a card with dues gets a **Pay** chip on Accounts (the owed amount moves into the caption; ListRow's right slot holds one thing). It opens the expense form with `payCardId`; `cardBillSeed` fills a TRANSFER from the first money-holding account into the card for the dues. A transfer, not an expense: the spending was already counted when each purchase went on the card. While wiring it, the form's "to" account learned to come from any seed (it used to read only an existing entry, so a remind-only transfer rule opened without its destination).
