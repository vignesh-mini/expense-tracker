import type { Transaction } from '@/features/expenses/types';
import { monthsBetween, summarizeGoal } from '../math';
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

describe('monthsBetween', () => {
  it('counts whole calendar months only', () => {
    expect(monthsBetween('2026-12-14', '2027-06-14')).toBe(6);
    expect(monthsBetween('2026-12-14', '2027-06-13')).toBe(5);
    expect(monthsBetween('2026-12-14', '2026-11-01')).toBe(0);
  });
});

describe('summarizeGoal', () => {
  it('adds the starting amount to tagged contributions and paces the rest', () => {
    const summary = summarizeGoal(goal, [contribution(8000), contribution(8000)], '2026-12-14');
    expect(summary.saved).toBe(26000);
    expect(summary.remaining).toBe(74000);
    expect(summary.percent).toBe(26);
    expect(summary.monthsLeft).toBe(6);
    expect(summary.neededPerMonth).toBeCloseTo(74000 / 6);
    expect(summary.done).toBe(false);
  });

  it('is done at the target and needs nothing more', () => {
    const summary = summarizeGoal(goal, [contribution(90000)], '2026-12-14');
    expect(summary.done).toBe(true);
    expect(summary.percent).toBe(100);
    expect(summary.monthsLeft).toBeNull();
  });

  it('paces against at least one month when the date is this month', () => {
    const summary = summarizeGoal({ ...goal, targetDate: '2026-12-20' }, [], '2026-12-14');
    expect(summary.monthsLeft).toBe(0);
    expect(summary.neededPerMonth).toBe(90000);
  });
});
