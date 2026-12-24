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
  selectAllTransactions,
  selectMonthCashFlow,
  selectMonthSpendingByCategory,
  selectSpendingForMonth,
  selectSpendingForYear,
  selectTransactionsForMonth,
  selectYearCashFlow,
  selectYearSpendingByCategory,
} from '@/features/expenses/selectors';
import { selectNetWorthHistory } from '@/features/loans/selectors';
import { monthlyFlows } from '@/features/reports/trends';
import { monthsOfYear, shiftMonth } from '@/utils/format';
import { monthReview } from './monthReview';
import { yearReview } from './yearReview';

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

/** Lesson 53: the twelve months of a year as cash-flow rows (reports' monthlyFlows). */
const selectYearMonths = createSelector(
  [selectAllTransactions, (_state: RootState, year: string) => year],
  (transactions, year) => monthlyFlows([...transactions], monthsOfYear(year)),
);

const selectYearEntryCount = createSelector(
  [selectAllTransactions, (_state: RootState, year: string) => year],
  (transactions, year) => transactions.filter((item) => item.date.startsWith(year)).length,
);

/**
 * Lesson 53: the year in review, joined from selectors that already exist.
 * Usage: `useAppSelector((state) => selectYearReview(state, '2026', today))`.
 */
export const selectYearReview = createSelector(
  [
    (_state: RootState, year: string) => year,
    (_state: RootState, _year: string, today: string) => today,
    (state: RootState, year: string) => selectYearCashFlow(state, year),
    (state: RootState, year: string) => selectYearCashFlow(state, String(Number(year) - 1)),
    (state: RootState, year: string) => selectYearSpendingByCategory(state, year),
    (state: RootState, year: string) => selectYearSpendingByCategory(state, String(Number(year) - 1)),
    (state: RootState, year: string) => selectYearMonths(state, year),
    (state: RootState, year: string) => selectSpendingForYear(state, year),
    (state: RootState, _year: string, today: string) => selectNetWorthHistory(state, today, null),
    (state: RootState, year: string) => selectYearEntryCount(state, year),
  ],
  (year, today, flow, previousFlow, categories, previousCategories, months, spending, netWorth, entries) =>
    yearReview({
      year,
      today,
      flow,
      previousFlow,
      categories,
      previousCategories,
      months,
      spending,
      netWorth,
      entries,
    }),
);
