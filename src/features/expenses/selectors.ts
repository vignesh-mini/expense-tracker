/**
 * Derived data lives in SELECTORS, not in state and not in components.
 *
 * - Not in state: storing `monthTotal` next to `items` means two things can
 *   disagree. Derive it instead.
 * - Not in components: three screens computing totals three different ways is
 *   how bugs are born.
 *
 * createSelector MEMOIZES: it re-runs the expensive function only when one of
 * its input selectors returns a new value. It also keeps react-redux happy,
 * because returning a *new* array from a plain selector on every call forces a
 * re-render each time any action is dispatched.
 */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { CATEGORY_META } from './categories';
import { selectExpenseItems } from './expensesSlice';
import type { Expense, ExpenseCategory } from './types';

const byNewestFirst = (a: Expense, b: Expense) =>
  b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);

export const selectAllExpenses = createSelector([selectExpenseItems], (items) =>
  [...items].sort(byNewestFirst),
);

export const selectExpenseById = (state: RootState, id: string): Expense | undefined =>
  selectExpenseItems(state).find((item) => item.id === id);

// A selector that takes an ARGUMENT: the second input selector just forwards it.
// Usage: useAppSelector((state) => selectExpensesForMonth(state, '2025-12'))
const selectMonthArg = (_state: RootState, month: string) => month;

export const selectExpensesForMonth = createSelector(
  [selectAllExpenses, selectMonthArg],
  (items, month) => items.filter((item) => item.date.startsWith(month)),
);

export const selectMonthTotal = createSelector([selectExpensesForMonth], (items) =>
  items.reduce((sum, item) => sum + item.amount, 0),
);

export interface CategoryTotal {
  category: ExpenseCategory;
  label: string;
  color: string;
  total: number;
  count: number;
  /** share of the month's spending, 0-100 */
  percent: number;
}

export const selectMonthTotalsByCategory = createSelector(
  [selectExpensesForMonth, selectMonthTotal],
  (items, monthTotal): CategoryTotal[] => {
    const buckets = new Map<ExpenseCategory, { total: number; count: number }>();
    for (const item of items) {
      const bucket = buckets.get(item.category) ?? { total: 0, count: 0 };
      bucket.total += item.amount;
      bucket.count += 1;
      buckets.set(item.category, bucket);
    }
    return [...buckets.entries()]
      .map(([category, { total, count }]) => ({
        category,
        label: CATEGORY_META[category].label,
        color: CATEGORY_META[category].color,
        total,
        count,
        percent: monthTotal > 0 ? Math.round((total / monthTotal) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);
  },
);
