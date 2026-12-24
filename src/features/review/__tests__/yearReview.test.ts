import type { NetWorthPoint } from '@/features/accounts/netWorthHistory';
import { toCashFlow } from '@/features/expenses/cashFlow';
import type { CategoryTotal } from '@/features/expenses/selectors';
import type { Transaction } from '@/features/expenses/types';
import { monthKeysEnding, type MonthFlow } from '@/features/reports/trends';
import { offeredReviewYear, yearReview, type YearReviewInput } from '../yearReview';

const row = (category: string, total: number): CategoryTotal => ({
  category,
  label: category,
  color: '#000',
  total,
  count: 1,
  percent: 0,
});

const month = (key: string, income: number, spent: number): MonthFlow => ({
  month: key,
  ...toCashFlow(income, spent, 0),
});

function spend(id: string, amount: number, date: string): Transaction {
  return {
    id,
    kind: 'expense',
    title: id,
    amount,
    category: 'food',
    date,
    note: '',
    accountId: null,
    toAccountId: null,
    recurringId: null,
    loanId: null,
    goalId: null,
    createdAt: '',
    updatedAt: '',
  };
}

const point = (key: string, netWorth: number): NetWorthPoint => ({
  month: key,
  date: `${key}-28`,
  accounts: netWorth,
  owed: 0,
  lent: 0,
  investments: 0,
  netWorth,
  change: null,
});

const base: YearReviewInput = {
  year: '2026',
  today: '2027-01-05',
  flow: toCashFlow(600000, 360000, 60000),
  previousFlow: toCashFlow(500000, 300000, 50000),
  categories: [row('food', 120000), row('rent', 144000), row('shopping', 50000)],
  previousCategories: [row('food', 100000), row('rent', 144000)],
  months: monthKeysEnding('2026-12', 12).map((key, i) => month(key, 50000, i === 4 ? 0 : 20000 + i * 1000)),
  spending: [spend('a', 500, '2026-01-02'), spend('tv', 45000, '2026-11-11'), spend('b', 200, '2026-11-11')],
  netWorth: [point('2025-12', 100000), point('2026-06', 160000), point('2026-12', 240000)],
  entries: 812,
};

describe('yearReview', () => {
  it('compares a finished year with the one before', () => {
    const review = yearReview(base);
    expect(review).toMatchObject({ complete: true, spentChange: 60000, spentChangePercent: 20, entries: 812 });
    expect(review.flow.savingsRate).toBe(40);
  });

  it('picks the costliest, lightest and best-saving months, skipping a month with no spending', () => {
    const review = yearReview(base);
    expect(review.costliest?.month).toBe('2026-12'); // 31,000
    expect(review.lightest?.month).toBe('2026-01'); // 20,000; May had nothing and is not "light"
    expect(review.bestSaver?.month).toBe('2026-05');
  });

  it('lists the top categories with last year, the biggest expense and the net worth change', () => {
    const review = yearReview(base);
    expect(review.categories.map((c) => [c.category, c.previous, c.change])).toEqual([
      ['food', 100000, 20000],
      ['rent', 144000, 0],
      ['shopping', 0, 50000],
    ]);
    expect(review.biggest?.id).toBe('tv');
    expect(review.netWorth).toEqual({ start: 100000, end: 240000, change: 140000 });
  });

  it('counts no-spend days over the whole year', () => {
    const review = yearReview(base);
    expect(review.days).toBe(365);
    expect(review.noSpendDays).toBe(363);
  });

  it('measures a running year up to today and its months so far', () => {
    const review = yearReview({ ...base, today: '2026-03-10', spending: [] });
    expect(review.complete).toBe(false);
    expect(review.months.map((m) => m.month)).toEqual(['2026-01', '2026-02', '2026-03']);
    expect(review.days).toBe(69);
    expect(review.lightest?.month).toBe('2026-01'); // March is still running
  });

  it('starts net worth at the first point of the year when nothing came before', () => {
    expect(yearReview({ ...base, netWorth: [point('2026-03', 50000), point('2026-12', 80000)] }).netWorth).toEqual({
      start: 50000,
      end: 80000,
      change: 30000,
    });
    expect(yearReview({ ...base, netWorth: [] }).netWorth).toBeNull();
  });
});

describe('offeredReviewYear', () => {
  it('offers last year in the first half of January only', () => {
    expect(offeredReviewYear('2027-01-01')).toBe('2026');
    expect(offeredReviewYear('2027-01-15')).toBe('2026');
    expect(offeredReviewYear('2027-01-16')).toBeNull();
    expect(offeredReviewYear('2026-12-31')).toBeNull();
  });
});
