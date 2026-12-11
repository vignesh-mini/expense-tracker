/**
 * CROSS-SLICE selectors: caps come from the budget slice, actual spending from
 * the expenses selectors. Neither slice knows the other exists; only this
 * derivation layer joins them. That is how the dashboard shows "spent vs cap"
 * without either slice storing a copy of the other's data.
 */
import { createSelector } from '@reduxjs/toolkit';
import { CATEGORY_META } from '@/features/expenses/categories';
import { selectMonthTotal, selectMonthTotalsByCategory } from '@/features/expenses/selectors';
import { EXPENSE_CATEGORIES } from '@/features/expenses/types';
import { colors } from '@/theme';
import { selectBudget } from './budgetSlice';
import { WARNING_RATIO, type BudgetKey, type BudgetLine, type BudgetStatus } from './types';

function statusFor(spent: number, limit: number): BudgetStatus {
  if (spent > limit) return 'over';
  if (spent >= limit * WARNING_RATIO) return 'warning';
  return 'ok';
}

function toLine(key: BudgetKey, label: string, color: string, limit: number, spent: number): BudgetLine {
  return {
    key,
    label,
    color,
    limit,
    spent,
    remaining: limit - spent,
    percent: Math.round((spent / limit) * 100),
    status: statusFor(spent, limit),
  };
}

export const selectHasBudget = createSelector(
  [selectBudget],
  (budget) => budget.monthlyLimit !== null || Object.keys(budget.categoryLimits).length > 0,
);

/**
 * Usage: selectBudgetLines(state, '2025-12').
 * Every input selector receives (state, month); selectBudget simply ignores
 * the second argument. The month cap comes first, then each category cap.
 */
export const selectBudgetLines = createSelector(
  [selectBudget, selectMonthTotal, selectMonthTotalsByCategory],
  (budget, monthTotal, byCategory): BudgetLine[] => {
    const lines: BudgetLine[] = [];
    if (budget.monthlyLimit) {
      lines.push(toLine('total', 'All spending', colors.primary, budget.monthlyLimit, monthTotal));
    }
    for (const category of EXPENSE_CATEGORIES) {
      const limit = budget.categoryLimits[category];
      if (!limit) continue;
      const spent = byCategory.find((row) => row.category === category)?.total ?? 0;
      const meta = CATEGORY_META[category];
      lines.push(toLine(category, meta.label, meta.color, limit, spent));
    }
    return lines;
  },
);

/** Only the lines that deserve attention, worst first. */
export const selectBudgetAlerts = createSelector([selectBudgetLines], (lines) =>
  lines.filter((line) => line.status !== 'ok').sort((a, b) => b.percent - a.percent),
);
