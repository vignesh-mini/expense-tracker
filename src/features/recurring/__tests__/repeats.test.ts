import type { Transaction } from '@/features/expenses/types';
import { findRepeats } from '../repeats';
import type { RecurringRule } from '../types';

const TODAY = '2026-12-24';

function tx(
  id: string,
  title: string,
  amount: number,
  date: string,
  overrides: Partial<Transaction> = {},
): Transaction {
  return {
    id,
    kind: 'expense',
    title,
    amount,
    category: 'entertainment',
    date,
    note: '',
    accountId: 'card',
    toAccountId: null,
    recurringId: null,
    loanId: null,
    goalId: null,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

const netflix = [
  tx('n1', 'Netflix', 649, '2026-09-10'),
  tx('n2', 'netflix ', 649, '2026-10-10'),
  tx('n3', 'Netflix', 649, '2026-11-09'),
  tx('n4', 'Netflix', 649, '2026-12-10'),
];

function rule(title: string): RecurringRule {
  return {
    id: 'r',
    kind: 'expense',
    title,
    amount: 649,
    category: 'entertainment',
    note: '',
    accountId: null,
    toAccountId: null,
    frequency: 'monthly',
    startDate: '2026-01-01',
    endDate: null,
    remindDaysBefore: 1,
    paused: false,
    mode: 'auto',
    loanId: null,
    goalId: null,
    lastGeneratedDate: null,
    lastReminderDate: null,
    createdAt: '',
    updatedAt: '',
  };
}

describe('findRepeats', () => {
  it('finds a monthly payment and starts its rule at the next one after today', () => {
    const [found] = findRepeats(netflix, [], TODAY);
    expect(found).toEqual({
      key: 'netflix|monthly',
      title: 'Netflix',
      amount: 649,
      category: 'entertainment',
      accountId: 'card',
      frequency: 'monthly',
      count: 4,
      lastDate: '2026-12-10',
      nextDate: '2027-01-10',
      yearlyCost: 7788,
    });
  });

  it('needs three in a row for monthly', () => {
    expect(findRepeats(netflix.slice(2), [], TODAY)).toEqual([]);
  });

  it('tolerates a small price change but not a different amount', () => {
    const raised = [...netflix.slice(0, 3), tx('n4', 'Netflix', 699, '2026-12-10')];
    expect(findRepeats(raised, [], TODAY)[0]).toMatchObject({ amount: 699, count: 4 });
    const odd = [...netflix.slice(0, 3), tx('n4', 'Netflix', 199, '2026-12-10')];
    expect(findRepeats(odd, [], TODAY)).toEqual([]);
  });

  it('breaks the run at an irregular gap', () => {
    const gappy = [
      tx('a', 'Gym', 1500, '2026-07-01'),
      tx('b', 'Gym', 1500, '2026-10-01'),
      tx('c', 'Gym', 1500, '2026-12-01'),
    ];
    expect(findRepeats(gappy, [], TODAY)).toEqual([]);
  });

  it('drops one that has stopped', () => {
    expect(findRepeats(netflix.slice(0, 3), [], '2027-01-01')).toEqual([]); // due 9 Dec, 23 days late
    expect(findRepeats(netflix.slice(0, 3), [], '2026-12-15')).toHaveLength(1); // 6 days late is fine
  });

  it('finds a yearly payment from two a year apart', () => {
    const insurance = [
      tx('i1', 'Car insurance', 12000, '2025-03-15', { category: 'bills' }),
      tx('i2', 'Car insurance', 12500, '2026-03-14', { category: 'bills' }),
    ];
    expect(findRepeats(insurance, [], TODAY)[0]).toMatchObject({
      frequency: 'yearly',
      nextDate: '2027-03-14',
      yearlyCost: 12500,
    });
  });

  it('leaves out what a rule covers, what was dismissed and linked entries', () => {
    expect(findRepeats(netflix, [rule('NETFLIX')], TODAY)).toEqual([]);
    expect(findRepeats(netflix, [], TODAY, ['netflix|monthly'])).toEqual([]);
    const fromRule = netflix.map((item) => ({ ...item, recurringId: 'r1' }));
    expect(findRepeats(fromRule, [], TODAY)).toEqual([]);
    const transfers = netflix.map((item) => ({ ...item, kind: 'transfer' as const }));
    expect(findRepeats(transfers, [], TODAY)).toEqual([]);
  });

  it('counts two entries on one day once and lists the dearest first', () => {
    const doubled = [...netflix, tx('n5', 'Netflix', 649, '2026-12-10')];
    const jio = [
      tx('j1', 'Jio recharge', 299, '2026-10-01'),
      tx('j2', 'Jio recharge', 299, '2026-10-29'),
      tx('j3', 'Jio recharge', 299, '2026-11-26'),
    ];
    const found = findRepeats([...doubled, ...jio], [], TODAY);
    expect(found.map((s) => [s.title, s.count])).toEqual([
      ['Netflix', 4],
      ['Jio recharge', 3],
    ]);
  });
});
