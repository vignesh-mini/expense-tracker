import type { Transaction } from '@/features/expenses/types';
import { fundCycle, fundsPlan, monthsToContribute, summarizeGoal } from '../math';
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

function contribution(amount: number, date = '2026-12-05'): Transaction {
  return {
    id: `c-${amount}`,
    kind: 'expense',
    title: 'SIP',
    amount,
    category: 'investment',
    date,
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
      const summary = summarizeGoal(
        hundred,
        amounts.map((amount) => contribution(amount)),
        '2026-12-14',
      );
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

describe('sinking funds (lesson 44)', () => {
  // Car insurance: ₹12,000 every 15 March, saved month by month.
  const insurance: Goal = {
    ...goal,
    id: 'ins',
    title: 'Car insurance',
    targetAmount: 12000,
    targetDate: '2026-03-15',
    startingAmount: 2000,
    repeatYearly: true,
  };

  it('rolls the due date forward a year at a time, keeping pay day in the cycle', () => {
    expect(fundCycle('2026-03-15', '2026-03-15')).toEqual({ dueDate: '2026-03-15', since: null });
    expect(fundCycle('2026-03-15', '2026-03-16')).toEqual({ dueDate: '2027-03-15', since: '2026-03-15' });
    expect(fundCycle('2026-03-15', '2028-01-01')).toEqual({ dueDate: '2028-03-15', since: '2027-03-15' });
    expect(fundCycle('2024-02-29', '2027-06-01')).toEqual({ dueDate: '2028-02-29', since: '2027-02-28' });
  });

  it('counts only contributions after the last due date, without the starting amount', () => {
    const summary = summarizeGoal(
      insurance,
      [
        contribution(9000, '2026-02-10'),
        contribution(1000, '2026-03-15'),
        contribution(1000, '2026-11-05'),
        contribution(1000, '2026-12-05'),
      ],
      '2026-12-14',
    );
    expect(summary).toMatchObject({
      repeating: true,
      dueDate: '2027-03-15',
      saved: 2000,
      remaining: 10000,
      done: false,
    });
    expect(summary.monthsLeft).toBe(4); // Dec, Jan, Feb, Mar
    expect(summary.thisMonth).toBe(1000);
    expect(summary.monthlyShare).toBe(2750); // (10,000 + 1,000) / 4
    expect(summary.stillThisMonth).toBe(1750);
  });

  it('counts the starting amount in the first cycle', () => {
    const summary = summarizeGoal({ ...insurance, targetDate: '2027-03-15' }, [], '2026-12-14');
    expect(summary.saved).toBe(2000);
    expect(summary.stillThisMonth).toBe(2500); // 10,000 over Dec..Mar
  });

  it('is ready, not done, when full, and only closing ends it', () => {
    const full = summarizeGoal(insurance, [contribution(12000, '2026-12-01')], '2026-12-14');
    expect(full).toMatchObject({ remaining: 0, percent: 100, done: false, stillThisMonth: 0 });
    expect(summarizeGoal({ ...insurance, closed: true }, [], '2026-12-14').done).toBe(true);
  });

  it('adds up what every open fund needs, leaving plain goals out', () => {
    const fees: Goal = { ...insurance, id: 'fees', targetAmount: 24000, targetDate: '2027-06-01', startingAmount: 0 };
    const summaries = [
      summarizeGoal(insurance, [], '2026-12-14'), // 12,000 over 4 months
      summarizeGoal({ ...fees, targetDate: '2026-06-01' }, [], '2026-12-14'), // due 1 Jun 2027: 24,000 over 7
      summarizeGoal(goal, [], '2026-12-14'), // a plain goal
    ];
    const plan = fundsPlan(summaries);
    expect(plan.funds.map((fund) => fund.goal.id)).toEqual(['ins', 'fees']);
    expect(plan.perMonth).toBe(6428.57);
    expect(plan.stillThisMonth).toBe(6428.57);
  });
});
