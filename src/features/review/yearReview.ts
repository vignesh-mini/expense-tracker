/**
 * The year in review (lesson 53), PURE: one calendar year next to the year
 * before, from numbers other selectors already compute. Tested in
 * __tests__/yearReview.test.ts. The month review (lesson 42) is the model:
 * this module only compares and picks, it never re-adds a total.
 *
 *   flow          selectYearCashFlow (lesson 21), this year and last
 *   categories    selectYearSpendingByCategory, this year and last
 *   months        reports' monthlyFlows (lesson 22) for the twelve months
 *   spending      the year's living spending entries (the biggest, no-spend days)
 *   net worth     netWorthHistory (lesson 45): where the year started and ended
 */
import type { NetWorthPoint } from '@/features/accounts/netWorthHistory';
import type { CashFlow } from '@/features/expenses/cashFlow';
import type { CategoryTotal } from '@/features/expenses/selectors';
import type { Transaction } from '@/features/expenses/types';
import type { MonthFlow } from '@/features/reports/trends';
import { addDays, daysBetween } from '@/features/recurring/schedule';
import { round2 } from '@/utils/money';
import type { CategoryChange } from './monthReview';

export const YEAR_TOP_CATEGORIES = 5;
/** Home offers last year's review in the first days of January. */
export const YEAR_OFFER_DAYS = 15;

export interface YearReview {
  year: string;
  complete: boolean;
  flow: CashFlow;
  previous: CashFlow;
  spentChange: number;
  spentChangePercent: number | null;
  /** the months that have begun, in order */
  months: MonthFlow[];
  /** the month that cost the most */
  costliest: MonthFlow | null;
  /** the finished month that cost the least (a month with no spending at all is not "light", it is untracked) */
  lightest: MonthFlow | null;
  /** the month that kept the biggest share of its income */
  bestSaver: MonthFlow | null;
  categories: CategoryChange[];
  biggest: Transaction | null;
  days: number;
  noSpendDays: number;
  netWorth: { start: number; end: number; change: number } | null;
  entries: number;
}

export interface YearReviewInput {
  year: string;
  today: string;
  flow: CashFlow;
  previousFlow: CashFlow;
  categories: CategoryTotal[];
  previousCategories: CategoryTotal[];
  months: MonthFlow[];
  spending: Transaction[];
  netWorth: NetWorthPoint[];
  entries: number;
}

export function yearReview(input: YearReviewInput): YearReview {
  const { year, today, flow, previousFlow } = input;
  const currentMonth = today.slice(0, 7);
  const complete = year < today.slice(0, 4);
  const months = input.months.filter((row) => row.month <= currentMonth);
  const spentMonths = months.filter((row) => row.spent > 0);
  const finished = spentMonths.filter((row) => row.month < currentMonth);
  const earning = months.filter((row) => row.income > 0 && row.savingsRate !== null);

  const previousById = new Map(input.previousCategories.map((row) => [row.category, row.total]));
  const categories = input.categories.slice(0, YEAR_TOP_CATEGORIES).map((row) => {
    const previous = previousById.get(row.category) ?? 0;
    return {
      category: row.category,
      label: row.label,
      color: row.color,
      total: row.total,
      previous,
      change: round2(row.total - previous),
    };
  });

  // Days that have happened in the year: all of a past year, up to today in this one.
  const first = `${year}-01-01`;
  const last = complete ? `${year}-12-31` : today < first ? first : today;
  const days = today < first ? 0 : daysBetween(first, last) + 1;
  const spendDays = new Set(input.spending.map((item) => item.date));
  let noSpendDays = 0;
  for (let date = first, i = 0; i < days; i++, date = addDays(date, 1)) {
    if (!spendDays.has(date)) noSpendDays += 1;
  }

  // Where the year started: the last month end BEFORE it, else its first point; where it ended: its last point.
  const before = input.netWorth.filter((point) => point.month < `${year}-01`).at(-1);
  const inside = input.netWorth.filter((point) => point.month.startsWith(year));
  const start = before ?? inside[0];
  const end = inside.at(-1);

  const spentChange = round2(flow.spent - previousFlow.spent);
  return {
    year,
    complete,
    flow,
    previous: previousFlow,
    spentChange,
    spentChangePercent: previousFlow.spent > 0 ? Math.round((spentChange / previousFlow.spent) * 100) : null,
    months,
    costliest: spentMonths.reduce<MonthFlow | null>((max, row) => (!max || row.spent > max.spent ? row : max), null),
    lightest: finished.reduce<MonthFlow | null>((min, row) => (!min || row.spent < min.spent ? row : min), null),
    bestSaver: earning.reduce<MonthFlow | null>(
      (best, row) => (!best || (row.savingsRate ?? 0) > (best.savingsRate ?? 0) ? row : best),
      null,
    ),
    categories,
    biggest: input.spending.reduce<Transaction | null>(
      (max, item) => (!max || item.amount > max.amount ? item : max),
      null,
    ),
    days,
    noSpendDays,
    netWorth:
      start && end ? { start: start.netWorth, end: end.netWorth, change: round2(end.netWorth - start.netWorth) } : null,
    entries: input.entries,
  };
}

/** The year whose review Home offers today: last year, during the first YEAR_OFFER_DAYS of January. */
export function offeredReviewYear(today: string): string | null {
  return today.slice(5, 7) === '01' && Number(today.slice(8)) <= YEAR_OFFER_DAYS
    ? String(Number(today.slice(0, 4)) - 1)
    : null;
}
