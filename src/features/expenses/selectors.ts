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
 *
 * Reselect 5 (bundled with RTK 2) remembers results PER ARGUMENT, so asking for
 * '2025-11' and '2025-12' in the same render does not thrash the cache.
 */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { datesOfMonth, formatMonthShort, monthsOfYear, shiftMonth } from '@/utils/format';
import { getCategoryMeta, selectCategoryMetaMap, type CategoryMetaMap } from '@/features/categories/selectors';
import { selectExpenseItems } from './expensesSlice';
import type { Expense, ExpenseCategory } from './types';

const byNewestFirst = (a: Expense, b: Expense) =>
  b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);

export const selectAllExpenses = createSelector([selectExpenseItems], (items) =>
  [...items].sort(byNewestFirst),
);

export const selectExpenseById = (state: RootState, id: string): Expense | undefined =>
  selectExpenseItems(state).find((item) => item.id === id);

// ---------------------------------------------------------------------------
// Filtering by period. Dates are "YYYY-MM-DD" strings, so "starts with
// '2025-12'" IS the month filter and "starts with '2025'" IS the year filter.
// That is the payoff of storing dates as ISO strings instead of Date objects.
// ---------------------------------------------------------------------------

// Selectors that take an ARGUMENT: the second input selector just forwards it.
// Usage: useAppSelector((state) => selectExpensesForMonth(state, '2025-12'))
const selectMonthArg = (_state: RootState, month: string) => month;
const selectYearArg = (_state: RootState, year: string) => year;
const selectDateArg = (_state: RootState, date: string) => date;

export const selectExpensesForMonth = createSelector(
  [selectAllExpenses, selectMonthArg],
  (items, month) => items.filter((item) => item.date.startsWith(month)),
);

export const selectExpensesForYear = createSelector(
  [selectAllExpenses, selectYearArg],
  (items, year) => items.filter((item) => item.date.startsWith(year)),
);

export const selectExpensesForDate = createSelector(
  [selectAllExpenses, selectDateArg],
  (items, date) => items.filter((item) => item.date === date),
);

const sumAmounts = (items: Expense[]) => items.reduce((sum, item) => sum + item.amount, 0);

export const selectMonthTotal = createSelector([selectExpensesForMonth], sumAmounts);
export const selectYearTotal = createSelector([selectExpensesForYear], sumAmounts);
export const selectDateTotal = createSelector([selectExpensesForDate], sumAmounts);

// ---------------------------------------------------------------------------
// Category breakdown (month or year)
// ---------------------------------------------------------------------------

export interface CategoryTotal {
  category: ExpenseCategory;
  label: string;
  color: string;
  total: number;
  count: number;
  /** share of the period's spending, 0-100 */
  percent: number;
}

/** Shared by the month and year breakdowns: group, sum, rank. */
function summarizeByCategory(items: Expense[], metaMap: CategoryMetaMap): CategoryTotal[] {
  const grandTotal = sumAmounts(items);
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
      label: getCategoryMeta(metaMap, category).label,
      color: getCategoryMeta(metaMap, category).color,
      total,
      count,
      percent: grandTotal > 0 ? Math.round((total / grandTotal) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export const selectMonthTotalsByCategory = createSelector(
  [selectExpensesForMonth, selectCategoryMetaMap],
  summarizeByCategory,
);
export const selectYearTotalsByCategory = createSelector(
  [selectExpensesForYear, selectCategoryMetaMap],
  summarizeByCategory,
);

// ---------------------------------------------------------------------------
// Time series for charts. A chart wants ONE point per slot on the x-axis,
// including empty ones, otherwise a month with expenses on 3 days would draw
// 3 bars squeezed together and the gaps (the interesting part!) disappear.
// ---------------------------------------------------------------------------

export interface TimePoint {
  /** "2025-12-10" for a day, "2025-12" for a month */
  key: string;
  /** short axis label: "10" or "Dec" */
  label: string;
  total: number;
}

export const selectDailyTotalsForMonth = createSelector(
  [selectExpensesForMonth, selectMonthArg],
  (items, month): TimePoint[] => {
    const totals = new Map<string, number>();
    for (const item of items) totals.set(item.date, (totals.get(item.date) ?? 0) + item.amount);
    return datesOfMonth(month).map((date) => ({
      key: date,
      label: String(Number(date.slice(8))), // "2025-12-07" -> "7"
      total: totals.get(date) ?? 0,
    }));
  },
);

export const selectMonthlyTotalsForYear = createSelector(
  [selectExpensesForYear, selectYearArg],
  (items, year): TimePoint[] => {
    const totals = new Map<string, number>();
    for (const item of items) {
      const month = item.date.slice(0, 7);
      totals.set(month, (totals.get(month) ?? 0) + item.amount);
    }
    return monthsOfYear(year).map((month) => ({
      key: month,
      label: formatMonthShort(month),
      total: totals.get(month) ?? 0,
    }));
  },
);

// ---------------------------------------------------------------------------
// Day-grouped sections for the list screen (SectionList wants `{ data }`).
// The heading text ("Today", "Yesterday") depends on the clock, so it is
// computed in the component: a selector must stay a pure function of state.
// ---------------------------------------------------------------------------

export interface ExpenseSection {
  date: string;
  total: number;
  data: Expense[];
}

/** Group a newest-first list into one section per day. Pure, so two selectors can share it. */
function groupByDay(items: Expense[]): ExpenseSection[] {
  const sections: ExpenseSection[] = [];
  for (const item of items) {
    // `items` is already newest-first, so equal dates are adjacent.
    const last = sections[sections.length - 1];
    if (last && last.date === item.date) {
      last.data.push(item);
      last.total += item.amount;
    } else {
      sections.push({ date: item.date, total: item.amount, data: [item] });
    }
  }
  return sections;
}

export const selectMonthSections = createSelector([selectExpensesForMonth], groupByDay);

// ---------------------------------------------------------------------------
// One category inside one period: the screen behind a dashboard row.
// `period` is "2025-12" or "2025". Dates are ISO strings, so the same
// startsWith() check is both the month filter and the year filter.
// ---------------------------------------------------------------------------

const selectPeriodArg = (_state: RootState, period: string) => period;
const selectCategoryArg = (_state: RootState, _period: string, category: ExpenseCategory) => category;

export const selectExpensesForCategoryInPeriod = createSelector(
  [selectAllExpenses, selectPeriodArg, selectCategoryArg],
  (items, period, category) => items.filter((item) => item.category === category && item.date.startsWith(period)),
);

export const selectCategorySectionsInPeriod = createSelector([selectExpensesForCategoryInPeriod], groupByDay);

// ---------------------------------------------------------------------------
// Insight: this month vs last month.
// ---------------------------------------------------------------------------

export interface MonthComparison {
  current: number;
  previous: number;
  /** +25 = spent 25% more than last month; null = nothing to compare against */
  changePercent: number | null;
}

export const selectMonthComparison = createSelector(
  [
    (state: RootState, month: string) => selectMonthTotal(state, month),
    (state: RootState, month: string) => selectMonthTotal(state, shiftMonth(month, -1)),
  ],
  (current, previous): MonthComparison => ({
    current,
    previous,
    changePercent: previous > 0 ? Math.round(((current - previous) / previous) * 100) : null,
  }),
);

// ---------------------------------------------------------------------------
// Category-grouped sections for the list screen's "Categories" view.
// Same shape idea as the day sections; only the grouping key differs. The
// label, icon and colour are resolved by the component through the category
// registry, so this selector stays independent of custom categories.
// ---------------------------------------------------------------------------

export interface CategorySection {
  category: ExpenseCategory;
  total: number;
  data: Expense[];
}

export const selectMonthCategorySections = createSelector(
  [selectExpensesForMonth],
  (items): CategorySection[] => {
    const groups = new Map<string, CategorySection>();
    for (const item of items) {
      // `items` is newest-first, so each group's data stays newest-first too.
      const group = groups.get(item.category);
      if (group) {
        group.data.push(item);
        group.total += item.amount;
      } else {
        groups.set(item.category, { category: item.category, total: item.amount, data: [item] });
      }
    }
    return [...groups.values()].sort((a, b) => b.total - a.total);
  },
);
