/**
 * Loan balances are derived from transactions tagged with the loan's id, so
 * these are cross-slice selectors in the style of budgets (lesson 10) and
 * accounts (lesson 15). `today` is always an argument: the clock never enters
 * a selector.
 */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectNetWorth } from '@/features/accounts/selectors';
import { selectAllTransactions } from '@/features/expenses/selectors';
import type { Transaction } from '@/features/expenses/types';
import { selectRecurringRules } from '@/features/recurring/recurringSlice';
import { daysBetween } from '@/features/recurring/schedule';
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
    map.set(item.loanId, [...(map.get(item.loanId) ?? []), item]);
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
    if (summary.loan.closed || summary.remaining === 0) continue;
    totals.openCount += 1;
    if (summary.loan.direction === 'owed') totals.owed += summary.remaining;
    else totals.lent += summary.remaining;
  }
  return totals;
});

/** Accounts minus what I owe plus what is owed to me: the real net worth. */
export const selectTotalNetWorth = createSelector(
  [selectNetWorth, selectDebtTotals],
  (accounts, debts) => accounts - debts.owed + debts.lent,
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
