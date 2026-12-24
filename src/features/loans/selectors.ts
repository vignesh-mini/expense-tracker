/**
 * Loan balances are derived from transactions tagged with the loan's id, so
 * these are cross-slice selectors in the style of budgets (lesson 10) and
 * accounts (lesson 15). `today` is always an argument: the clock never enters
 * a selector.
 */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { netWorthHistory } from '@/features/accounts/netWorthHistory';
import { selectHoldings } from '@/features/investments/investmentsSlice';
import { selectEntriesByHolding, selectPortfolio } from '@/features/investments/selectors';
import { selectNetWorth } from '@/features/accounts/selectors';
import { selectAllTransactions } from '@/features/expenses/selectors';
import type { Transaction } from '@/features/expenses/types';
import { selectRecurringRules } from '@/features/recurring/recurringSlice';
import { daysBetween } from '@/features/recurring/schedule';
import { round2 } from '@/utils/money';
import { selectLoans } from './loansSlice';
import { summarizeLoan, type LoanSummary } from './math';
import type { Loan } from './types';

const selectTodayArg = (_state: RootState, today: string) => today;
const selectDaysArg = (_state: RootState, _today: string, days: number) => days;

/** Payments grouped by loan id, newest first (the transaction list is already sorted). */
export const selectPaymentsByLoan = createSelector([selectAllTransactions], (items) => {
  const map = new Map<string, Transaction[]>();
  for (const item of items) {
    if (!item.loanId) continue;
    // Push into the existing bucket (audit L4): re-spreading the array per item made this quadratic.
    const bucket = map.get(item.loanId);
    if (bucket) bucket.push(item);
    else map.set(item.loanId, [item]);
  }
  return map;
});

export const selectLoanSummaries = createSelector(
  [selectLoans, selectPaymentsByLoan, selectTodayArg],
  (loans, paymentsByLoan, today): LoanSummary[] =>
    loans.map((loan) => summarizeLoan(loan, paymentsByLoan.get(loan.id) ?? [], today)),
);

export interface DebtTotals {
  /** remaining on open loans I owe */
  owed: number;
  /** remaining on open loans owed to me */
  lent: number;
  openCount: number;
}

export const selectDebtTotals = createSelector([selectLoanSummaries], (summaries): DebtTotals => {
  const totals: DebtTotals = { owed: 0, lent: 0, openCount: 0 };
  for (const summary of summaries) {
    // `remaining` is rounded to paise by loans/math.ts (audit M4), so a settled loan is exactly 0.
    if (summary.loan.closed || summary.remaining === 0) continue;
    totals.openCount += 1;
    if (summary.loan.direction === 'owed') totals.owed += summary.remaining;
    else totals.lent += summary.remaining;
  }
  totals.owed = round2(totals.owed);
  totals.lent = round2(totals.lent);
  return totals;
});

/**
 * Accounts minus what I owe plus what is owed to me: the real net worth.
 * Lesson 54: plus what the open investments are worth. Money invested left an
 * account as an investment expense, so without them a SIP would look like
 * money gone; the holding's typed value brings it back, at market value.
 */
export const selectTotalNetWorth = createSelector(
  [selectNetWorth, selectDebtTotals, (state: RootState, today: string) => selectPortfolio(state, today).value],
  (accounts, debts, investments) => round2(accounts - debts.owed + debts.lent + investments),
);

export interface UpcomingLoanDue {
  summary: LoanSummary;
  dueDate: string;
  daysUntil: number;
}

/**
 * Instalments due within `days`. A loan whose EMI already has a recurring
 * rule is skipped here: the rule's own reminder covers it, and listing both
 * would show the same payment twice.
 */
export const selectUpcomingLoanDues = createSelector(
  [selectLoanSummaries, selectRecurringRules, selectTodayArg, selectDaysArg],
  (summaries, rules, today, days): UpcomingLoanDue[] => {
    const coveredByRule = new Set(rules.filter((rule) => !rule.paused && rule.loanId).map((rule) => rule.loanId));
    return summaries
      .filter((summary) => summary.nextDueDate && !coveredByRule.has(summary.loan.id))
      .map((summary) => ({
        summary,
        dueDate: summary.nextDueDate as string,
        daysUntil: daysBetween(today, summary.nextDueDate as string),
      }))
      .filter((due) => due.daysUntil <= days)
      .sort((a, b) => a.daysUntil - b.daysUntil);
  },
);

export const selectLoanById = (state: RootState, id: string): Loan | undefined =>
  selectLoans(state).find((loan) => loan.id === id);

export const selectLoanPayments = (state: RootState, id: string): Transaction[] =>
  selectPaymentsByLoan(state).get(id) ?? [];

export const selectRuleForLoan = (state: RootState, loanId: string) =>
  selectRecurringRules(state).find((rule) => rule.loanId === loanId);

/**
 * Lesson 45: net worth at the end of each month, worked out again from the
 * entries and loans (accounts/netWorthHistory.ts). `months` = how many to show,
 * null = since the first entry. Its last point equals selectTotalNetWorth.
 */
export const selectNetWorthHistory = createSelector(
  [
    selectAccounts,
    selectAllTransactions,
    selectLoans,
    selectPaymentsByLoan,
    selectTodayArg,
    (_state: RootState, _today: string, months: number | null) => months,
    selectHoldings,
    selectEntriesByHolding,
    (state: RootState, today: string) => selectPortfolio(state, today).value,
  ],
  (accounts, transactions, loans, paymentsByLoan, today, months, holdings, entriesByHolding, holdingsValue) =>
    netWorthHistory({
      accounts,
      transactions,
      loans,
      paymentsByLoan,
      today,
      months,
      holdings: { items: holdings, entriesByHolding, todayValue: holdingsValue },
    }),
);
