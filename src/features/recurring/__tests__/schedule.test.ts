import type { Transaction } from '@/features/expenses/types';
import {
  addMonthsClamped,
  currentDue,
  dueDatesThrough,
  generatedExpenseId,
  isSamePeriod,
  nextDueOnOrAfter,
  occurrence,
  planProcessing,
} from '../schedule';
import type { RecurringRule } from '../types';

function rule(overrides: Partial<RecurringRule>): RecurringRule {
  return {
    id: 'r1',
    kind: 'expense',
    title: 'Rent',
    amount: 12000,
    category: 'bills',
    note: '',
    accountId: null,
    toAccountId: null,
    frequency: 'monthly',
    startDate: '2026-01-31',
    endDate: null,
    remindDaysBefore: 2,
    paused: false,
    mode: 'auto',
    loanId: null,
    goalId: null,
    lastGeneratedDate: null,
    lastReminderDate: null,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

describe('addMonthsClamped', () => {
  it('clamps to the shorter month and springs back to the anchor day', () => {
    expect(addMonthsClamped('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsClamped('2026-01-31', 2)).toBe('2026-03-31');
    expect(addMonthsClamped('2028-01-31', 1)).toBe('2028-02-29'); // leap year
    expect(addMonthsClamped('2026-11-15', 2)).toBe('2027-01-15'); // year roll-over
  });
});

describe('occurrence', () => {
  it('steps by week and by year', () => {
    expect(occurrence({ frequency: 'weekly', startDate: '2026-12-01' }, 2)).toBe('2026-12-15');
    expect(occurrence({ frequency: 'yearly', startDate: '2026-03-10' }, 1)).toBe('2027-03-10');
  });
});

describe('nextDueOnOrAfter', () => {
  it('finds the next due date and respects the end date', () => {
    expect(nextDueOnOrAfter(rule({}), '2026-02-10')).toBe('2026-02-28');
    expect(nextDueOnOrAfter(rule({ endDate: '2026-02-28' }), '2026-03-01')).toBeNull();
  });
});

describe('dueDatesThrough', () => {
  it('catches up every missed due date, but only those after lastGeneratedDate', () => {
    expect(dueDatesThrough(rule({}), '2026-03-15')).toEqual(['2026-01-31', '2026-02-28']);
    expect(dueDatesThrough(rule({ lastGeneratedDate: '2026-01-31' }), '2026-03-15')).toEqual(['2026-02-28']);
    expect(dueDatesThrough(rule({ startDate: '2027-01-01' }), '2026-12-14')).toEqual([]);
  });
});

describe('planProcessing', () => {
  const existing: Transaction = {
    id: 't1',
    kind: 'expense',
    title: 'Rent',
    amount: 12000,
    category: 'bills',
    date: '2026-01-31',
    note: '',
    accountId: null,
    toAccountId: null,
    recurringId: 'r1',
    loanId: null,
    goalId: null,
    createdAt: '',
    updatedAt: '',
  };

  it('skips due dates that already have a transaction from the rule', () => {
    const plan = planProcessing([rule({})], [existing], '2026-03-01');
    expect(plan.creations.map((c) => c.dueDate)).toEqual(['2026-02-28']);
  });

  it('ignores paused rules entirely', () => {
    const plan = planProcessing([rule({ paused: true })], [], '2026-03-01');
    expect(plan.creations).toEqual([]);
    expect(plan.reminders).toEqual([]);
  });

  it('reminds within the lead time, once per due date', () => {
    const r = rule({ startDate: '2026-12-20', remindDaysBefore: 2 });
    expect(planProcessing([r], [], '2026-12-17').reminders).toEqual([]);
    expect(planProcessing([r], [], '2026-12-18').reminders).toMatchObject([{ dueDate: '2026-12-20', daysUntil: 2 }]);
    expect(planProcessing([{ ...r, lastReminderDate: '2026-12-20' }], [], '2026-12-19').reminders).toEqual([]);
  });
});

describe('remind-only rules', () => {
  const chit = rule({ id: 'chit', title: 'Gold chit', amount: 5000, mode: 'manual', startDate: '2026-12-05' });
  const entered: Transaction = {
    id: 't2',
    kind: 'expense',
    title: 'Gold chit',
    amount: 5000,
    category: 'savings',
    date: '2027-01-19', // paid on the 19th, not the 5th: still January's entry
    note: '',
    accountId: null,
    toAccountId: null,
    recurringId: 'chit',
    loanId: null,
    goalId: null,
    createdAt: '',
    updatedAt: '',
  };

  it('isSamePeriod compares months, years, or a few days either side of a weekly due', () => {
    expect(isSamePeriod('monthly', '2027-01-05', '2027-01-31')).toBe(true);
    expect(isSamePeriod('monthly', '2027-01-05', '2027-02-01')).toBe(false);
    expect(isSamePeriod('yearly', '2027-03-01', '2027-12-25')).toBe(true);
    expect(isSamePeriod('weekly', '2027-01-05', '2027-01-08')).toBe(true);
    expect(isSamePeriod('weekly', '2027-01-05', '2027-01-09')).toBe(false);
  });

  it('currentDue keeps this period open after its due day, then moves on', () => {
    expect(currentDue(chit, '2026-12-03')).toBe('2026-12-05');
    expect(currentDue(chit, '2026-12-14')).toBe('2026-12-05');
    expect(currentDue(chit, '2027-01-01')).toBe('2027-01-05');
  });

  it('never creates transactions and skips the reminder once the period is entered', () => {
    expect(planProcessing([chit], [], '2027-01-05').creations).toEqual([]);
    expect(planProcessing([chit], [], '2027-01-05').reminders).toMatchObject([{ dueDate: '2027-01-05' }]);
    expect(planProcessing([chit], [entered], '2027-01-05').reminders).toEqual([]);
  });
});

describe('generatedExpenseId', () => {
  it('is the same on every device for the same rule and due date', () => {
    expect(generatedExpenseId('r1', '2027-01-05')).toBe('r1_2027-01-05');
  });
});
