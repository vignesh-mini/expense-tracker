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
 *
 * Lesson 15: the store now holds TRANSACTIONS of three kinds. The base
 * selectors split them once (`selectAllExpenses`, `selectAllIncome`), and
 * everything that already existed keeps deriving from the expense slice of
 * that split, so budgets, charts and category breakdowns still mean "spending".
 */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { datesOfMonth, formatMonthShort, monthsOfYear, shiftMonth } from '@/utils/format';
import { round2 } from '@/utils/money';
import { compareText } from '@/utils/order';
import {
  getCategoryMeta,
  selectCategoryMetaMap,
  selectCategoryOptions,
  type CategoryMetaMap,
} from '@/features/categories/selectors';
import { incomeAmount, isSettlement, ownAmount, othersShare, spentAmount } from '@/features/splits/split';
import { toCashFlow } from './cashFlow';
import { quickPicks } from './quickPicks';
import { inPeriod, type Period } from './period';
import { selectExpenseItems } from './expensesSlice';
import { SET_ASIDE_CATEGORIES, type ExpenseCategory, type Transaction } from './types';

export type { CashFlow } from './cashFlow';

// Newest first; the id breaks ties (audit M3) so two rows written in one batch, with the same
// timestamp, keep a fixed order now that the server no longer sorts the subscription.
const byNewestFirst = (a: Transaction, b: Transaction) =>
  b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) || compareText(b.id, a.id);

/** Every kind, newest first: what the list screen shows. */
export const selectAllTransactions = createSelector([selectExpenseItems], (items) => [...items].sort(byNewestFirst));

/**
 * Spending only: what budgets, charts and category breakdowns are about.
 *
 * Lesson 38: a split bill enters this list at YOUR share. Every total, budget,
 * chart and the Safe to spend card read from here, so they all agree without
 * knowing splits exist. The list screen and account balances read
 * `selectAllTransactions`, where the bill keeps its full amount and its split.
 */
export const selectAllExpenses = createSelector([selectAllTransactions], (items) =>
  items
    .filter((item) => item.kind === 'expense')
    // `split: null` on the copy: its amount is ALREADY your share, so nothing may subtract again.
    .map((item) => (othersShare(item) > 0 ? { ...item, amount: ownAmount(item), split: null } : item)),
);

/** Living expenses: spending that is gone. Budgets, the chart and "Out" use this (lesson 21). */
export const selectAllSpending = createSelector([selectAllExpenses], (items) =>
  items.filter((item) => !SET_ASIDE_CATEGORIES.has(item.category)),
);

/** Savings and investments: still yours. Shown apart from spending everywhere. */
export const selectAllSetAside = createSelector([selectAllExpenses], (items) =>
  items.filter((item) => SET_ASIDE_CATEGORIES.has(item.category)),
);

/** Lesson 38: a friend paying back a split bill is money in, but not income. */
export const selectAllIncome = createSelector([selectAllTransactions], (items) =>
  items.filter((item) => item.kind === 'income' && !isSettlement(item)),
);

/**
 * Lesson 39: the one-tap chips on the Add form. Usage:
 * `selectQuickPicks(state, 'expense', today)`; derived from history, never stored.
 */
export const selectQuickPicks = createSelector(
  [
    selectAllTransactions,
    (_state: RootState, kind: 'expense' | 'income') => kind,
    (_state: RootState, _kind: 'expense' | 'income', today: string) => today,
  ],
  (items, kind, today) => quickPicks(items, kind, today),
);

/** The Home tab's "Recent" card: the newest few of any kind. */
export const selectRecentTransactions = createSelector([selectAllTransactions], (items) => items.slice(0, 5));

export const selectExpenseById = (state: RootState, id: string): Transaction | undefined =>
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

export const selectTransactionsForMonth = createSelector([selectAllTransactions, selectMonthArg], (items, month) =>
  items.filter((item) => item.date.startsWith(month)),
);

export const selectExpensesForMonth = createSelector([selectAllExpenses, selectMonthArg], (items, month) =>
  items.filter((item) => item.date.startsWith(month)),
);

export const selectExpensesForYear = createSelector([selectAllExpenses, selectYearArg], (items, year) =>
  items.filter((item) => item.date.startsWith(year)),
);

export const selectSpendingForMonth = createSelector([selectAllSpending, selectMonthArg], (items, month) =>
  items.filter((item) => item.date.startsWith(month)),
);

export const selectSpendingForYear = createSelector([selectAllSpending, selectYearArg], (items, year) =>
  items.filter((item) => item.date.startsWith(year)),
);

export const selectSetAsideForMonth = createSelector([selectAllSetAside, selectMonthArg], (items, month) =>
  items.filter((item) => item.date.startsWith(month)),
);

export const selectSetAsideForYear = createSelector([selectAllSetAside, selectYearArg], (items, year) =>
  items.filter((item) => item.date.startsWith(year)),
);

export const selectIncomeForMonth = createSelector([selectAllIncome, selectMonthArg], (items, month) =>
  items.filter((item) => item.date.startsWith(month)),
);

export const selectIncomeForYear = createSelector([selectAllIncome, selectYearArg], (items, year) =>
  items.filter((item) => item.date.startsWith(year)),
);

// Rounded to paise (audit M4): a float sum of two-decimal amounts can miss by 1e-14, which is
// enough to turn "left ₹0" into "-₹0.00" and a reached cap into 99%.
const sumAmounts = (items: Transaction[]) => round2(items.reduce((sum, item) => sum + item.amount, 0));

// "Total" means LIVING spending since lesson 21; set-aside money has its own selectors.
export const selectMonthTotal = createSelector([selectSpendingForMonth], sumAmounts);
export const selectYearTotal = createSelector([selectSpendingForYear], sumAmounts);
export const selectMonthSetAside = createSelector([selectSetAsideForMonth], sumAmounts);
export const selectYearSetAside = createSelector([selectSetAsideForYear], sumAmounts);
export const selectMonthIncome = createSelector([selectIncomeForMonth], sumAmounts);
export const selectYearIncome = createSelector([selectIncomeForYear], sumAmounts);

// ---------------------------------------------------------------------------
// Cash flow: in, out, set aside, and what was left. The numbers people want.
// The arithmetic lives in cashFlow.ts (pure, tested); these only memoize it.
// ---------------------------------------------------------------------------

export const selectMonthCashFlow = createSelector(
  [selectMonthIncome, selectMonthTotal, selectMonthSetAside],
  toCashFlow,
);
export const selectYearCashFlow = createSelector([selectYearIncome, selectYearTotal, selectYearSetAside], toCashFlow);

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
function summarizeByCategory(items: Transaction[], metaMap: CategoryMetaMap): CategoryTotal[] {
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
      total: round2(total),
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
/**
 * The same breakdown over LIVING SPENDING only (lesson 21: savings and investments are set aside,
 * not spent). Insights uses these so its rows and percentages add up to the "Spent" number above
 * them. The budget keeps the full versions: a cap on Savings still needs its total.
 */
export const selectMonthSpendingByCategory = createSelector(
  [selectSpendingForMonth, selectCategoryMetaMap],
  summarizeByCategory,
);
export const selectYearSpendingByCategory = createSelector(
  [selectSpendingForYear, selectCategoryMetaMap],
  summarizeByCategory,
);
/** The month's three biggest spending categories. */
export const selectMonthTopCategories = createSelector([selectMonthSpendingByCategory], (rows) => rows.slice(0, 3));
/** Same shape for income sources, so the dashboard can reuse its row component. */
export const selectMonthIncomeByCategory = createSelector(
  [selectIncomeForMonth, selectCategoryMetaMap],
  summarizeByCategory,
);
export const selectYearIncomeByCategory = createSelector(
  [selectIncomeForYear, selectCategoryMetaMap],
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
  [selectSpendingForMonth, selectMonthArg],
  (items, month): TimePoint[] => {
    const totals = new Map<string, number>();
    for (const item of items) totals.set(item.date, (totals.get(item.date) ?? 0) + item.amount);
    return datesOfMonth(month).map((date) => ({
      key: date,
      label: String(Number(date.slice(8))), // "2025-12-07" -> "7"
      total: round2(totals.get(date) ?? 0),
    }));
  },
);

export const selectMonthlyTotalsForYear = createSelector(
  [selectSpendingForYear, selectYearArg],
  (items, year): TimePoint[] => {
    const totals = new Map<string, number>();
    for (const item of items) {
      const month = item.date.slice(0, 7);
      totals.set(month, (totals.get(month) ?? 0) + item.amount);
    }
    return monthsOfYear(year).map((month) => ({
      key: month,
      label: formatMonthShort(month),
      total: round2(totals.get(month) ?? 0),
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
  /** spent that day (expenses only) */
  total: number;
  /** received that day (income only); transfers count in neither */
  income: number;
  data: Transaction[];
}

/** Group a newest-first list into one section per day. Pure, so several selectors share it. */
function groupByDay(items: Transaction[]): ExpenseSection[] {
  const sections: ExpenseSection[] = [];
  for (const item of items) {
    // `items` is already newest-first, so equal dates are adjacent.
    let section = sections[sections.length - 1];
    if (!section || section.date !== item.date) {
      section = { date: item.date, total: 0, income: 0, data: [] };
      sections.push(section);
    }
    section.data.push(item);
    // Your share of a split bill; a settle-up is not income (lesson 38).
    section.total += spentAmount(item);
    section.income += incomeAmount(item);
  }
  for (const section of sections) {
    section.total = round2(section.total);
    section.income = round2(section.income);
  }
  return sections;
}

/** The list screen shows every kind; the day header separates spent from received. */
export const selectMonthSections = createSelector([selectTransactionsForMonth], groupByDay);

// ---------------------------------------------------------------------------
// One category inside one period: the screen behind a dashboard row.
// `period` is "2025-12" or "2025". Dates are ISO strings, so the same
// startsWith() check is both the month filter and the year filter.
// ---------------------------------------------------------------------------

const selectPeriodArg = (_state: RootState, period: string) => period;
const selectCategoryArg = (_state: RootState, _period: string, category: ExpenseCategory) => category;

export const selectExpensesForCategoryInPeriod = createSelector(
  [selectAllTransactions, selectPeriodArg, selectCategoryArg],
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
  data: Transaction[];
}

/** Group newest-first rows by category, biggest total first. Pure, so the month and period selectors share it. */
function groupByCategory(items: Transaction[]): CategorySection[] {
  const groups = new Map<string, CategorySection>();
  for (const item of items) {
    // `items` is newest-first, so each group's data stays newest-first too.
    const group = groups.get(item.category);
    if (group) {
      group.data.push(item);
      group.total += item.kind === 'expense' ? ownAmount(item) : item.amount;
    } else {
      const total = item.kind === 'expense' ? ownAmount(item) : item.amount;
      groups.set(item.category, { category: item.category, total, data: [item] });
    }
  }
  for (const group of groups.values()) group.total = round2(group.total);
  return [...groups.values()].sort((a, b) => b.total - a.total);
}

export const selectMonthCategorySections = createSelector([selectTransactionsForMonth], groupByCategory);

// ---------------------------------------------------------------------------
// Any period (a day, a week or a month) for the Expenses tab's Day/Week/Month
// switch. A week can straddle two months, so these filter by an inclusive
// range (period.ts) instead of a startsWith() prefix. Pass the Period object
// the screen keeps in state: the SAME object between renders is what lets
// createSelector return its cached result.
// ---------------------------------------------------------------------------

const selectRangeArg = (_state: RootState, period: Period) => period;

export const selectTransactionsInPeriod = createSelector([selectAllTransactions, selectRangeArg], (items, period) =>
  items.filter((item) => inPeriod(item.date, period)),
);
const selectSpendingInPeriod = createSelector([selectAllSpending, selectRangeArg], (items, period) =>
  items.filter((item) => inPeriod(item.date, period)),
);
const selectSetAsideInPeriod = createSelector([selectAllSetAside, selectRangeArg], (items, period) =>
  items.filter((item) => inPeriod(item.date, period)),
);
const selectIncomeInPeriod = createSelector([selectAllIncome, selectRangeArg], (items, period) =>
  items.filter((item) => inPeriod(item.date, period)),
);

export const selectPeriodSections = createSelector([selectTransactionsInPeriod], groupByDay);
export const selectPeriodCategorySections = createSelector([selectTransactionsInPeriod], groupByCategory);
export const selectPeriodCashFlow = createSelector(
  [selectIncomeInPeriod, selectSpendingInPeriod, selectSetAsideInPeriod],
  (income, spent, setAside) => toCashFlow(sumAmounts(income), sumAmounts(spent), sumAmounts(setAside)),
);
export const selectPeriodTopCategories = createSelector(
  [selectSpendingInPeriod, selectCategoryMetaMap],
  (items, metaMap) => summarizeByCategory(items, metaMap).slice(0, 3),
);

/**
 * Lesson 51: what the quick-add line needs besides the accounts: your own
 * category names, so "zumba 500" lands in your "Fitness" category.
 */
export const selectCustomCategoryHints = createSelector([selectCategoryOptions], (options) =>
  options.filter((option) => option.custom).map((option) => ({ id: option.id, label: option.meta.label })),
);
