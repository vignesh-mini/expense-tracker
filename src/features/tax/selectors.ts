/**
 * Lesson 48: one financial year's tax-saving sections, from the tagged
 * entries. `yearStart` ("2026-04-01") and `today` are arguments, so the
 * selector stays pure and remembers each year separately.
 */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectAllTransactions } from '@/features/expenses/selectors';
import { financialYear, taxSummary } from './tax';

export const selectTaxSummary = createSelector(
  [
    selectAllTransactions,
    (_state: RootState, yearStart: string) => yearStart,
    (_state: RootState, _yearStart: string, today: string) => today,
  ],
  (transactions, yearStart, today) => taxSummary(transactions, financialYear(yearStart), today),
);
