/**
 * The month review (lesson 42), PURE: one month's numbers next to the month
 * before, reduced to what a person reads on the 1st: did I spend more or less,
 * where did it go, what changed most, did the budget hold.
 *
 * It takes what the existing selectors already compute (cash flow, the
 * category breakdown over LIVING spending, the budget lines, the month's
 * spending entries) and only compares them, so the review can never disagree
 * with Insights or the budget screen. No clock: `today` is a parameter.
 */
import type { BudgetLine } from '@/features/budgets/types';
import type { CashFlow } from '@/features/expenses/cashFlow';
import type { CategoryTotal } from '@/features/expenses/selectors';
import type { Transaction } from '@/features/expenses/types';
import { datesOfMonth, monthKey, shiftMonth } from '@/utils/format';
import { round2 } from '@/utils/money';

/** A category change smaller than this (₹) is noise, not a "went up most". */
export const MIN_CHANGE = 100;
/** How many categories "Where it went" lists. */
export const TOP_CATEGORIES = 5;
/** Home offers last month's review on the first days of a month. */
export const REVIEW_OFFER_DAYS = 7;

export interface CategoryChange {
  category: string;
  label: string;
  color: string;
  total: number;
  previous: number;
  /** total − previous; negative when it came down */
  change: number;
}

export interface MonthReview {
  month: string;
  previousMonth: string;
  /** false while the month is still running */
  complete: boolean;
  flow: CashFlow;
  previous: CashFlow;
  /** living spending, this month − last month */
  spentChange: number;
  /** that change as a whole percentage of last month; null when last month had no spending */
  spentChangePercent: number | null;
  categories: CategoryChange[];
  rise: CategoryChange | null;
  drop: CategoryChange | null;
  /** the largest single living expense (your share of a split bill) */
  biggest: Transaction | null;
  /** days counted: the whole month, or up to today while it runs */
  days: number;
  noSpendDays: number;
  dailyAverage: number;
  /** every entry of the month, any kind */
  entries: number;
  /** null when no cap is set */
  budget: { total: number; within: number; over: BudgetLine[] } | null;
}

export interface MonthReviewInput {
  month: string;
  today: string;
  flow: CashFlow;
  previousFlow: CashFlow;
  /** living spending by category, this month and last (selectMonthSpendingByCategory) */
  categories: CategoryTotal[];
  previousCategories: CategoryTotal[];
  /** this month's living spending entries (selectSpendingForMonth: split bills at your share) */
  spending: Transaction[];
  budgetLines: BudgetLine[];
  entries: number;
}

export function monthReview(input: MonthReviewInput): MonthReview {
  const { month, today, flow, previousFlow } = input;
  const complete = month < monthKey(today);

  // Every category of either month, so one that fell to zero can still be "came down most".
  const previousById = new Map(input.previousCategories.map((row) => [row.category, row]));
  const changes: CategoryChange[] = input.categories.map((row) => {
    const previous = previousById.get(row.category)?.total ?? 0;
    return {
      category: row.category,
      label: row.label,
      color: row.color,
      total: row.total,
      previous,
      change: round2(row.total - previous),
    };
  });
  const seen = new Set(changes.map((row) => row.category));
  for (const row of input.previousCategories) {
    if (!seen.has(row.category)) {
      changes.push({
        category: row.category,
        label: row.label,
        color: row.color,
        total: 0,
        previous: row.total,
        change: -row.total,
      });
    }
  }
  const rise = changes.reduce<CategoryChange | null>(
    (best, row) => (row.change >= MIN_CHANGE && row.change > (best?.change ?? 0) ? row : best),
    null,
  );
  const drop = changes.reduce<CategoryChange | null>(
    (best, row) => (row.change <= -MIN_CHANGE && row.change < (best?.change ?? 0) ? row : best),
    null,
  );

  // Days that have happened: a running month is measured up to today, like Insights' average.
  const dates = datesOfMonth(month).filter((date) => date <= today);
  const spendDays = new Set(input.spending.map((item) => item.date));
  const noSpendDays = dates.filter((date) => !spendDays.has(date)).length;
  const biggest = input.spending.reduce<Transaction | null>(
    (best, item) => (item.amount > (best?.amount ?? 0) ? item : best),
    null,
  );

  const spentChange = round2(flow.spent - previousFlow.spent);
  const over = input.budgetLines.filter((line) => line.status === 'over').sort((a, b) => b.percent - a.percent);

  return {
    month,
    previousMonth: shiftMonth(month, -1),
    complete,
    flow,
    previous: previousFlow,
    spentChange,
    spentChangePercent: previousFlow.spent > 0 ? Math.round((spentChange / previousFlow.spent) * 100) : null,
    categories: changes.filter((row) => row.total > 0).slice(0, TOP_CATEGORIES),
    rise,
    drop,
    biggest,
    days: dates.length,
    noSpendDays,
    dailyAverage: dates.length > 0 ? round2(flow.spent / dates.length) : 0,
    entries: input.entries,
    budget:
      input.budgetLines.length > 0
        ? { total: input.budgetLines.length, within: input.budgetLines.length - over.length, over }
        : null,
  };
}

/** The month whose review Home offers today: last month, during the first REVIEW_OFFER_DAYS days. */
export function offeredReviewMonth(today: string): string | null {
  return Number(today.slice(8)) <= REVIEW_OFFER_DAYS ? shiftMonth(monthKey(today), -1) : null;
}

/** When the "your review is ready" reminder fires: the 1st of next month. */
export function nextReviewDay(today: string): string {
  return `${shiftMonth(monthKey(today), 1)}-01`;
}
