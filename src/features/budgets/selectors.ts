/**
 * CROSS-SLICE selectors: caps come from the budget slice, actual spending from
 * the expenses selectors, names and colours from the category registry.
 * None of those slices knows the others exist; only this derivation layer
 * joins them. That is how the dashboard shows "spent vs cap" without any slice
 * storing a copy of another's data.
 */
import { createSelector } from '@reduxjs/toolkit';
import { selectAllCategoryOptions, selectHiddenCategoryIds } from '@/features/categories/selectors';
import { selectMonthTotal, selectMonthTotalsByCategory } from '@/features/expenses/selectors';
import { colors } from '@/theme';
import { selectBudget } from './budgetSlice';
import { WARNING_RATIO, type BudgetKey, type BudgetLine, type BudgetStatus } from './types';
import { selectLanguage } from '@/i18n/languageSlice';
import { stringsFor } from '@/i18n/locale';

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
 * Every input selector receives (state, month); the ones that only need state
 * simply ignore the second argument. The month cap comes first, then each
 * category cap in picker order. A cap for a category that no longer exists is
 * skipped rather than shown with a broken name.
 */
export const selectBudgetLines = createSelector(
  // ALL options: a cap on a category the user later removed from the pickers still counts.
  [selectBudget, selectMonthTotal, selectMonthTotalsByCategory, selectAllCategoryOptions, selectLanguage],
  (budget, monthTotal, byCategory, options, language): BudgetLine[] => {
    const lines: BudgetLine[] = [];
    if (budget.monthlyLimit) {
      // "Living expenses" since lesson 21: savings and investments are set aside, not spent.
      // Lesson 35: the label is built here, so the selector takes the language as an input.
      lines.push(toLine('total', stringsFor(language).budget.living, colors.primary, budget.monthlyLimit, monthTotal));
    }
    for (const { id, meta } of options) {
      const limit = budget.categoryLimits[id];
      if (!limit) continue;
      const spent = byCategory.find((row) => row.category === id)?.total ?? 0;
      lines.push(toLine(id, meta.label, meta.color, limit, spent));
    }
    return lines;
  },
);

/** Only the lines that deserve attention, worst first. */
export const selectBudgetAlerts = createSelector([selectBudgetLines], (lines) =>
  lines.filter((line) => line.status !== 'ok').sort((a, b) => b.percent - a.percent),
);

/**
 * The budget form's rows: the categories the pickers show, plus any removed
 * one that still carries a cap (so saving the form does not silently drop it).
 */
export const selectBudgetCategoryOptions = createSelector(
  [selectAllCategoryOptions, selectHiddenCategoryIds, selectBudget],
  (options, hidden, budget) =>
    options.filter((option) => !hidden.has(option.id) || Boolean(budget.categoryLimits[option.id])),
);
