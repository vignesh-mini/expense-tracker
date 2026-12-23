/**
 * Reports (lesson 22), the maths. PURE: transactions and month keys in, rows
 * out. No Redux, no clock (the end month is a parameter), so trends.test.ts
 * pins every rule and the screen is only composition.
 */
import { incomeAmount, ownAmount } from '@/features/splits/split';
import { toCashFlow, type CashFlow } from '@/features/expenses/cashFlow';
import { SET_ASIDE_CATEGORIES, type Transaction } from '@/features/expenses/types';
import { shiftMonth } from '@/utils/format';

export interface MonthFlow extends CashFlow {
  /** "YYYY-MM" */
  month: string;
}

/** The `count` month keys ending at `endMonth`, oldest first: "2026-07" ... "2026-12". */
export function monthKeysEnding(endMonth: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => shiftMonth(endMonth, i - (count - 1)));
}

/**
 * In, spent, set aside, saved and left for each month, in the order given.
 * A month with nothing recorded is a zero row, not a missing one, so the
 * chart keeps its columns aligned with the calendar.
 */
export function monthlyFlows(transactions: Transaction[], months: string[]): MonthFlow[] {
  const sums = new Map(months.map((month) => [month, { income: 0, spent: 0, setAside: 0 }]));
  for (const item of transactions) {
    const bucket = sums.get(item.date.slice(0, 7));
    if (!bucket) continue;
    // Lesson 38: a settle-up is not income, and a split bill counts at your share.
    if (item.kind === 'income') bucket.income += incomeAmount(item);
    else if (item.kind === 'expense') {
      if (SET_ASIDE_CATEGORIES.has(item.category)) bucket.setAside += ownAmount(item);
      else bucket.spent += ownAmount(item);
    }
    // transfers move money between accounts and are neither in nor out
  }
  return months.map((month) => {
    const { income, spent, setAside } = sums.get(month) ?? { income: 0, spent: 0, setAside: 0 };
    return { month, ...toCashFlow(income, spent, setAside) };
  });
}

export interface CategoryTrend {
  category: string;
  /** living spending in this category this month */
  current: number;
  /** mean over the earlier months that have any spending at all */
  average: number;
  /** current vs average, in percent; null when there is nothing to compare against */
  changePercent: number | null;
}

/**
 * This month's living spending per category against the average of the
 * `lookback` months before it. Months with no spending at all (before the
 * user started tracking) are left out of the average instead of dragging it
 * to zero. Biggest this month first; categories with nothing anywhere are
 * omitted.
 */
export function categoryTrends(transactions: Transaction[], month: string, lookback = 3): CategoryTrend[] {
  const history = new Set(monthKeysEnding(shiftMonth(month, -1), lookback));
  const current = new Map<string, number>();
  const past = new Map<string, number>();
  const activeMonths = new Set<string>();

  for (const item of transactions) {
    if (item.kind !== 'expense' || SET_ASIDE_CATEGORIES.has(item.category)) continue;
    const key = item.date.slice(0, 7);
    if (key === month) {
      current.set(item.category, (current.get(item.category) ?? 0) + ownAmount(item));
    } else if (history.has(key)) {
      past.set(item.category, (past.get(item.category) ?? 0) + ownAmount(item));
      activeMonths.add(key);
    }
  }

  const divisor = activeMonths.size;
  const categories = new Set([...current.keys(), ...past.keys()]);
  return [...categories]
    .map((category) => {
      const now = current.get(category) ?? 0;
      const average = divisor > 0 ? (past.get(category) ?? 0) / divisor : 0;
      const changePercent = average > 0 ? Math.round(((now - average) / average) * 100) : null;
      return { category, current: now, average, changePercent };
    })
    .sort((a, b) => b.current - a.current || b.average - a.average);
}
