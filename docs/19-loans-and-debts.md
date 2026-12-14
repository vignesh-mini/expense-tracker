# 19 · Loans and debts

Files covered: `src/features/loans/*`, `src/features/expenses/types.ts` (`loanId`, `loan`, `loan_repaid`), `src/features/expenses/screens/AddEditExpenseScreen.tsx`, `src/features/recurring/types.ts` (`loanId`), `src/features/home/screens/HomeScreen.tsx`, `firestore.rules`

## What this lesson adds

Settings → **Loans & debts**, in both directions:

- **I owe**: gold loan, personal loan, vehicle EMI, credit card, a hand loan from a relative (kai kadan). Terms: principal, interest %, EMI, due day, start, tenure, the account it is paid from.
- **Owed to me**: money lent to a friend, with the same fields.
- Each loan has a detail screen: remaining balance with a progress bar, the terms, the projected **finish month**, every payment so far, and two actions: *Record payment* and *Set up EMI rule*.
- Home shows the real **net worth** (accounts − owed + owed to you), a Loans & debts card, and loan instalments in the Upcoming list.

Before you run it: `firestore.rules` gained `users/{uid}/loans`. Republish.

## A payment is a transaction

The loan document stores only the **terms**. What has been paid is derived from transactions that carry the loan's id:

```ts
// expenses/types.ts
loanId: string | null;   // set when this entry is a loan payment
```

So "Record payment" simply opens the normal transaction form pre-filled (EMI amount, the loan's account, category *Loan & EMI* or *Loan repaid to me*) with `loanId` set. The payment shows up in your spending, moves the account balance, and reduces the loan, all from one record. No separate payments collection, no double entry, nothing to keep in sync. This is the same "one source of truth, derive the rest" rule that gave us account balances in lesson 15.

`summarizeLoan(loan, payments, today)` in `math.ts` is pure and tested: paid, remaining (never below zero), percent, next due date from the due day (clamped to short months), months left at the current EMI, and the projected end month. Amortisation (how much of each EMI is interest) is deliberately not modelled; for a household ledger the questions are "how much is left" and "when does it end".

## EMIs reuse the recurring system

A loan with an EMI and a due day does not need its own scheduler. The loan form ticks "Create a monthly EMI rule" by default, and `emiRuleFor(loan, today)` builds a recurring rule (lesson 18) from the terms: monthly, from the next due day, ending after the tenure, reminding two days before, **tagged with `loanId`**. Transactions the rule generates therefore carry the loan id too, and the loan balance falls every month without anyone tapping anything.

The link runs the other way as well: the rule form opened from a loan is pre-filled by the same function, and the detail screen shows *Edit EMI rule* once one exists. The Upcoming list skips a loan's own due date when a rule covers it, so the EMI appears once.

Composition over duplication: three features (transactions, recurring, loans) share one field name and one helper, and no feature knows the internals of another.

## Two honest simplifications

1. **Taking the loan is not income.** When you borrow ₹1,00,000 the money lands in your bank, but it is not earnings and must not inflate the savings rate. The app does not record the disbursement as a transaction; adjust the account's opening balance if you track that account. The same applies to lending: handing over cash is not spending. The remaining balance is what matters, and that is derived.
2. **Repayments received are shown as income** (category *Loan repaid to me*). Strictly it is return of capital, but a separate "neither" kind would complicate every selector for a rare case. The category makes it easy to exclude later; that is an exercise.

Write such decisions down. The next person to read the dashboard will wonder why net worth did not jump when a loan arrived.

## Net worth, finally honest

```ts
export const selectTotalNetWorth = createSelector(
  [selectNetWorth, selectDebtTotals],
  (accounts, debts) => accounts - debts.owed + debts.lent,
);
```

The accounts selector from lesson 15 is unchanged; loans compose on top of it. Home's hero uses the total and lists the three parts under it.

## Self-test

1. Record a payment larger than the remaining balance. What does the detail screen show, and why does `summarizeLoan` clamp instead of going negative?
2. Why is `loanId` a field on transactions rather than a `payments` sub-collection under each loan? Name one thing that would be harder with the sub-collection.
3. Delete a loan that has a linked EMI rule. What keeps happening next month, and what should the user do?
4. A hand loan has no EMI and no due day. Which parts of the summary are null, and how does the list row describe it?
