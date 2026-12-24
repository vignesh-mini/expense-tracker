/**
 * The month review joined from selectors that already exist (lesson 42): the
 * same cash flow as Insights, the same category breakdown, the same budget
 * lines. monthReview.ts only compares them.
 *
 * Usage: `useAppSelector((state) => selectMonthReview(state, '2026-11', today))`.
 * Every input receives (state, month, today); reselect 5 remembers results per
 * argument, so last month's numbers are computed once, not on every render.
 */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectBudgetLines } from '@/features/budgets/selectors';
import {
  selectMonthCashFlow,
  selectMonthSpendingByCategory,
  selectSpendingForMonth,
  selectTransactionsForMonth,
} from '@/features/expenses/selectors';
import { shiftMonth } from '@/utils/format';
import { monthReview } from './monthReview';

const selectMonth = (_state: RootState, month: string) => month;
const selectToday = (_state: RootState, _month: string, today: string) => today;

export const selectMonthReview = createSelector(
  [
    selectMonth,
    selectToday,
    (state: RootState, month: string) => selectMonthCashFlow(state, month),
    (state: RootState, month: string) => selectMonthCashFlow(state, shiftMonth(month, -1)),
    (state: RootState, month: string) => selectMonthSpendingByCategory(state, month),
    (state: RootState, month: string) => selectMonthSpendingByCategory(state, shiftMonth(month, -1)),
    (state: RootState, month: string) => selectSpendingForMonth(state, month),
    // Today's caps: the budget document keeps no history, so an old month is measured against them.
    (state: RootState, month: string) => selectBudgetLines(state, month),
    (state: RootState, month: string) => selectTransactionsForMonth(state, month).length,
  ],
  (month, today, flow, previousFlow, categories, previousCategories, spending, budgetLines, entries) =>
    monthReview({ month, today, flow, previousFlow, categories, previousCategories, spending, budgetLines, entries }),
);
