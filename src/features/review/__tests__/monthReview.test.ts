import type { BudgetLine } from '@/features/budgets/types';
import { toCashFlow } from '@/features/expenses/cashFlow';
import type { CategoryTotal } from '@/features/expenses/selectors';
import type { Transaction } from '@/features/expenses/types';
import { monthReview, nextReviewDay, offeredReviewMonth, type MonthReviewInput } from '../monthReview';

function row(category: string, total: number): CategoryTotal {
  return { category, label: category, color: '#000', total, count: 1, percent: 0 };
}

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

function line(key: string, limit: number, spent: number): BudgetLine {
  return {
    key,
    label: key,
    color: '#000',
    limit,
    spent,
    remaining: limit - spent,
    percent: Math.round((spent / limit) * 100),
    status: spent > limit ? 'over' : 'ok',
  };
}

const base: MonthReviewInput = {
  month: '2026-11',
  today: '2026-12-02',
  flow: toCashFlow(50000, 30000, 5000),
  previousFlow: toCashFlow(50000, 25000, 5000),
  categories: [row('food', 12000), row('shopping', 9000), row('petrol', 5000), row('bills', 4000)],
  previousCategories: [row('food', 10000), row('shopping', 3000), row('petrol', 5050), row('health', 6950)],
  spending: [spend('a', 9000, '2026-11-03'), spend('b', 400, '2026-11-03'), spend('c', 2000, '2026-11-20')],
  budgetLines: [],
  entries: 42,
};

describe('monthReview', () => {
  it('compares living spending with the month before', () => {
    const review = monthReview(base);
    expect(review).toMatchObject({
      previousMonth: '2026-10',
      complete: true,
      spentChange: 5000,
      spentChangePercent: 20,
      entries: 42,
    });
    expect(review.flow.savingsRate).toBe(40);
  });

  it('finds what went up most and what came down most, including a category that fell to zero', () => {
    const review = monthReview(base);
    expect(review.rise).toMatchObject({ category: 'shopping', previous: 3000, change: 6000 });
    expect(review.drop).toMatchObject({ category: 'health', total: 0, change: -6950 });
  });

  it('ignores changes under MIN_CHANGE', () => {
    const review = monthReview({
      ...base,
      categories: [row('food', 10050)],
      previousCategories: [row('food', 10000)],
    });
    expect(review.rise).toBeNull();
    expect(review.drop).toBeNull();
  });

  it('lists this month’s categories with last month alongside, without the ones now at zero', () => {
    const review = monthReview(base);
    expect(review.categories.map((c) => [c.category, c.previous])).toEqual([
      ['food', 10000],
      ['shopping', 3000],
      ['petrol', 5050],
      ['bills', 0],
    ]);
  });

  it('counts no-spend days, the daily average and the biggest expense over the whole month', () => {
    const review = monthReview(base);
    expect(review.days).toBe(30);
    expect(review.noSpendDays).toBe(28); // spending on the 3rd and the 20th only
    expect(review.dailyAverage).toBe(1000);
    expect(review.biggest?.id).toBe('a');
  });

  it('measures a running month up to today only', () => {
    const review = monthReview({ ...base, month: '2026-12', today: '2026-12-10', spending: [] });
    expect(review.complete).toBe(false);
    expect(review.days).toBe(10);
    expect(review.noSpendDays).toBe(10);
    expect(review.dailyAverage).toBe(3000);
  });

  it('has no percentage when last month had no spending', () => {
    const review = monthReview({ ...base, previousFlow: toCashFlow(0, 0, 0), previousCategories: [] });
    expect(review.spentChangePercent).toBeNull();
    expect(review.rise?.category).toBe('food');
  });

  it('reports the caps kept and broken, worst first, or null without a budget', () => {
    expect(monthReview(base).budget).toBeNull();
    const review = monthReview({
      ...base,
      budgetLines: [line('total', 40000, 30000), line('food', 10000, 12000), line('shopping', 5000, 9000)],
    });
    expect(review.budget?.total).toBe(3);
    expect(review.budget?.within).toBe(1);
    expect(review.budget?.over.map((l) => l.key)).toEqual(['shopping', 'food']);
  });
});

describe('when to offer the review', () => {
  it('offers last month during the first seven days', () => {
    expect(offeredReviewMonth('2027-01-01')).toBe('2026-12');
    expect(offeredReviewMonth('2027-01-07')).toBe('2026-12');
    expect(offeredReviewMonth('2027-01-08')).toBeNull();
  });

  it('reminds on the 1st of next month', () => {
    expect(nextReviewDay('2026-12-24')).toBe('2027-01-01');
    expect(nextReviewDay('2026-11-01')).toBe('2026-12-01');
  });
});
