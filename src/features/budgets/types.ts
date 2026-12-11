/**
 * A budget is a set of monthly CAPS. It is stored once, not per month: most
 * people keep the same limits every month, and the dashboard compares any
 * month's spending against them. Per-month budgets are left as an exercise.
 */
import type { ExpenseCategory } from '@/features/expenses/types';

export interface Budget {
  /** Cap for all spending in a month; null = not set. */
  monthlyLimit: number | null;
  /** Caps per category; a missing key means "no cap for that category". */
  categoryLimits: Partial<Record<ExpenseCategory, number>>;
}

export const EMPTY_BUDGET: Budget = { monthlyLimit: null, categoryLimits: {} };

/** Crossing 80% of a cap is a warning; crossing 100% is "over". */
export const WARNING_RATIO = 0.8;

export type BudgetStatus = 'ok' | 'warning' | 'over';

/** 'total' is the whole-month cap; everything else is a category cap. */
export type BudgetKey = 'total' | ExpenseCategory;

/** One cap compared against actual spending: exactly what a progress bar needs. */
export interface BudgetLine {
  key: BudgetKey;
  label: string;
  color: string;
  limit: number;
  spent: number;
  /** negative when over budget */
  remaining: number;
  /** 0-100+, deliberately NOT clamped so "150%" can be shown */
  percent: number;
  status: BudgetStatus;
}
