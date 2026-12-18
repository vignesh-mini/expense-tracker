import type { Transaction } from '@/features/expenses/types';
import { monthsToContribute, summarizeGoal } from '../math';
import type { Goal } from '../types';

const goal: Goal = {
  id: 'g1',
  title: 'Bike',
  targetAmount: 100000,
  targetDate: '2027-06-14',
  startingAmount: 10000,
  icon: 'bicycle-outline',
  color: '#34D399',
  note: '',
  closed: false,
  createdAt: '',
  updatedAt: '',
};

function contribution(amount: number): Transaction {
  return {
    id: `c-${amount}`,
    kind: 'expense',
    title: 'SIP',
    amount,
    category: 'investment',
    date: '2026-12-05',
    note: '',
    accountId: null,
    toAccountId: null,
    recurringId: null,
    loanId: null,
    goalId: 'g1',
    createdAt: '',
    updatedAt: '',
  };
}

describe('monthsToContribute', () => {
  it('counts calendar months including the current one, never below one', () => {
    expect(monthsToContribute('2026-12-14', '2027-09-20')).toBe(10); // Dec, Jan ... Sep
    expect(monthsToContribute('2026-12-14', '2026-12-20')).toBe(1);
    expect(monthsToContribute('2026-12-14', '2026-11-01')).toBe(1);
  });
});

describe('summarizeGoal', () => {
  it('adds the starting amount to tagged contributions and paces the rest', () => {
    const summary = summarizeGoal(goal, [contribution(8000), contribution(8000)], '2026-12-14');
    expect(summary.saved).toBe(26000);
    expect(summary.remaining).toBe(74000);
    expect(summary.percent).toBe(26);
    expect(summary.monthsLeft).toBe(7); // Dec through Jun
    expect(summary.neededPerMonth).toBeCloseTo(74000 / 7);
    expect(summary.done).toBe(false);
  });

  it('is done at the target and needs nothing more', () => {
    const summary = summarizeGoal(goal, [contribution(90000)], '2026-12-14');
    expect(summary.done).toBe(true);
    expect(summary.percent).toBe(100);
    expect(summary.monthsLeft).toBeNull();
  });

  it('is done when two-decimal contributions reach the target in float arithmetic (audit M4)', () => {
    const hundred: Goal = { ...goal, targetAmount: 100, startingAmount: 0, targetDate: null };
    // 33.33 + 33.33 + 33.34 happens to be exact in binary floats; 0.02 + 64.07 + 35.91 is 99.99999999999999.
    for (const amounts of [
      [33.33, 33.33, 33.34],
      [0.02, 64.07, 35.91],
    ]) {
      const summary = summarizeGoal(hundred, amounts.map(contribution), '2026-12-14');
      expect(summary.saved).toBe(100);
      expect(summary.remaining).toBe(0);
      expect(summary.percent).toBe(100);
      expect(summary.done).toBe(true);
    }
  });

  it('paces against one month when the date is this month', () => {
    const summary = summarizeGoal({ ...goal, targetDate: '2026-12-20' }, [], '2026-12-14');
    expect(summary.monthsLeft).toBe(1);
    expect(summary.neededPerMonth).toBe(90000);
  });
});

describe('summarizeGoal, a chit', () => {
  it('matches the instalment when the remaining months equal the remaining instalments', () => {
    // ₹5,000 × 11 chit: one paid in November, December still pending, last one in September.
    const chit: Goal = { ...goal, targetAmount: 55000, startingAmount: 5000, targetDate: '2027-09-20' };
    const summary = summarizeGoal(chit, [], '2026-12-14');
    expect(summary.monthsLeft).toBe(10);
    expect(summary.neededPerMonth).toBe(5000);
  });
});
