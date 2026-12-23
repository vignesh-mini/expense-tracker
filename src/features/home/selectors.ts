/**
 * Home's cross-slice selector for "Safe to spend" (lesson 37). Like the budget
 * selectors, it only JOINS what other slices already derive; the arithmetic
 * lives in the pure `safeToSpend.ts`.
 *
 * Usage: `useAppSelector((state) => selectSafeToSpend(state, today))`. `today`
 * is an argument, not a clock read, so the selector stays pure and memoized:
 * it recomputes when a transaction, rule or the budget changes, or the date does.
 */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectBudget } from '@/features/budgets/budgetSlice';
import {
  selectAllTransactions,
  selectMonthIncome,
  selectMonthSetAside,
  selectSpendingForMonth,
} from '@/features/expenses/selectors';
import { selectRecurringRules } from '@/features/recurring/recurringSlice';
import { monthKey } from '@/utils/format';
import { safeToSpend } from './safeToSpend';

const selectToday = (_state: RootState, today: string) => today;

export const selectSafeToSpend = createSelector(
  [
    selectToday,
    selectBudget,
    (state: RootState, today: string) => selectSpendingForMonth(state, monthKey(today)),
    (state: RootState, today: string) => selectMonthIncome(state, monthKey(today)),
    (state: RootState, today: string) => selectMonthSetAside(state, monthKey(today)),
    selectRecurringRules,
    selectAllTransactions,
  ],
  (today, budget, spending, income, setAside, rules, transactions) =>
    safeToSpend({ today, monthlyLimit: budget.monthlyLimit, spending, income, setAside, rules, transactions }),
);
