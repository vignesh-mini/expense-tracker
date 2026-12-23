# 38. Split bills

Dinner for four, ₹1,200, paid from your bank. Your bank really is ₹1,200 lighter, but only ₹300 of it was your spending; the other ₹900 is money your friends owe you. When Arun sends his ₹300 back by UPI, your bank goes up, but you did not EARN ₹300.

The app now keeps all three facts straight: tap **Split this bill** on the Add expense form, and **Settings › Split bills** shows who owes you what, with **Settle up** to record a pay-back.

## The model: one bill, two numbers

The first idea was to reuse Loans (lesson 19): a "lent" loan per friend. It does not fit. A loan has a fixed principal, while a friend's balance grows with every shared bill and shrinks with every pay-back. So a split lives ON the expense:

```ts
{ kind: 'expense', amount: 1200, split: [{ name: 'Arun', amount: 300 }, ...] }   // the bill
{ kind: 'income', amount: 300, category: 'settlement', settledWith: 'Arun' }     // the pay-back
```

- `amount` stays the whole bill, because it is what left the account. Account balances (`balances.ts`) did not change at all.
- Your SPENDING is `ownAmount` = bill − others' shares.
- A pay-back is kind income, so it lands in the account, but `isSettlement` keeps it out of income.

Both fields are OPTIONAL (`split?`, `settledWith?`), unlike `loanId` and `goalId`. Older documents and the dozen places that build a transaction without a split stay untouched; `toTransaction` reads them defensively (`toSplit` keeps only well-formed shares). No migration, no rules change.

## One rule for every total

`splits/split.ts` (pure, tested) holds four helpers: `ownAmount`, `spentAmount`, `incomeAmount`, `isSettlement`. The danger in this lesson is a screen that still sums `item.amount` and shows ₹1,200 of "spending". Two kinds of fix:

- **At the root.** `selectAllExpenses` maps a split bill to a copy whose `amount` is your share, and `selectAllIncome` drops settlements. Budgets, category totals, charts, Safe to spend (lesson 37) and the budget alerts all derive from those two, so they became right without being touched. The copy sets `split: null`: its amount is already your share, and a later `ownAmount` on it must not subtract the shares a second time.
- **Where code reads all kinds.** The day sections, `listView.filterSections`, `reports/trends.ts`, `paymentMethods.ts` and the CSV work on `selectAllTransactions` (full bills, needed for the list and balances), so they call the helpers.

`grep -rn "\.amount"` over the features folder was the checklist: every sum is either on the mapped lists or goes through a helper.

## Who owes what: derived

`personBalances(transactions)` walks every split share (+) and every pay-back (−) and groups them by `personKey` (trimmed, collapsed spaces, lower-case), so "Arun", " arun " and "ARUN" are one person; the name shown is the latest spelling. Nothing is stored. Edit a bill, change a share, delete a pay-back, and every balance follows, like account balances. Ties sort by name, so the order never depends on which entry arrived first.

The names are just labels. The people you split with are not users of the app and are never contacted; the privacy policy says so, and the Data safety answer mentions them.

## The form

`SplitEditor` starts EVEN: until an amount is typed, every person shows an equal part of the CURRENT bill (`resolveShares` with `custom` false), so adding a person or changing the bill re-splits by itself. `equalShares` works in paise and leaves the odd paisa with the payer (₹1,000 three ways is 333.33 + 333.33 for them, 333.34 for you). Typing an amount switches to custom and freezes everyone's current share, so nothing jumps; **Split equally** switches back. Names used before are one-tap chips.

`shareProblem` refuses a missing name, a zero share, or shares above the bill. Your own share may be zero: you paid for them. Only plain spending can be split (`canSplit`): not income, a transfer, savings, or a loan payment.

The unsaved-changes guard compares flat values, so the share rows join the draft as one `JSON.stringify` string.

## Not in this version

- **Someone else paid.** Recording "Priya paid, I owe ₹300" needs an expense that moved no money of yours yet, and paying her later that is not spending. That is the mirror model and a lesson of its own.
- Groups ("Goa trip") and reminders to friends.

## Testing

- `split.test.ts`: own share, settlements not income, even split with the paisa, `shareProblem`, one person under different spellings, balances and history order.
- `splitSelectors.test.tsx`: through a real store, the month total is ₹300, income is 0, the bank moved by −1,200 + 300, the day sections agree, and the balances; then the editor (even split, custom amount, Split equally, chips).
- `csv.test.ts`: `amount` keeps the bill, `your_share` and `split_with` added.

## Self-test

1. Why does `selectAllExpenses` set `split: null` on the copy it makes?
2. A friend pays back by UPI into your bank. Which two numbers change, and which must not?
3. Why are `split` and `settledWith` optional when `loanId` and `goalId` are required?
