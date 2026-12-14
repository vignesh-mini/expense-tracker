import type { Transaction } from '@/features/expenses/types';
import { categoryTrends, monthKeysEnding, monthlyFlows } from '../trends';

let seq = 0;
function tx(overrides: Partial<Transaction> & Pick<Transaction, 'date' | 'amount'>): Transaction {
  seq += 1;
  return {
    id: `t${seq}`,
    kind: 'expense',
    title: 'x',
    category: 'food',
    note: '',
    accountId: null,
    toAccountId: null,
    recurringId: null,
    loanId: null,
    goalId: null,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

describe('monthKeysEnding', () => {
  it('walks back across the year boundary, oldest first', () => {
    expect(monthKeysEnding('2027-02', 4)).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
  });
});

describe('monthlyFlows', () => {
  const items = [
    tx({ kind: 'income', category: 'salary', date: '2026-12-01', amount: 43792 }),
    tx({ date: '2026-12-07', amount: 8546 }),
    tx({ category: 'investment', date: '2026-12-05', amount: 8000 }),
    tx({ kind: 'transfer', category: 'transfer', date: '2026-12-09', amount: 5000 }),
    tx({ date: '2026-10-20', amount: 100 }),
  ];

  it('splits each month into in, living spending and set aside; transfers are neither', () => {
    const rows = monthlyFlows(items, monthKeysEnding('2026-12', 3));
    expect(rows.map((r) => r.month)).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(rows[2]).toMatchObject({ income: 43792, spent: 8546, setAside: 8000, saved: 35246, left: 27246 });
    expect(rows[1]).toMatchObject({ income: 0, spent: 0, setAside: 0, savingsRate: null }); // zero row, not missing
    expect(rows[0].spent).toBe(100);
  });
});

describe('categoryTrends', () => {
  const items = [
    tx({ category: 'food', date: '2026-12-03', amount: 1200 }),
    tx({ category: 'groceries', date: '2026-12-07', amount: 4819 }),
    tx({ category: 'investment', date: '2026-12-05', amount: 8000 }), // set aside: never a "trend"
    tx({ category: 'food', date: '2026-11-10', amount: 800 }),
    tx({ category: 'food', date: '2026-10-10', amount: 1200 }),
    tx({ category: 'petrol', date: '2026-11-11', amount: 500 }),
  ];

  it('averages over the months that have data and reports the change in percent', () => {
    const rows = categoryTrends(items, '2026-12', 3);
    // Oct and Nov have spending, Sep does not: the average divides by 2, not 3.
    expect(rows.find((r) => r.category === 'food')).toMatchObject({ current: 1200, average: 1000, changePercent: 20 });
    expect(rows.find((r) => r.category === 'groceries')).toMatchObject({
      current: 4819,
      average: 0,
      changePercent: null,
    });
    expect(rows.find((r) => r.category === 'petrol')).toMatchObject({ current: 0, average: 250, changePercent: -100 });
    expect(rows.some((r) => r.category === 'investment')).toBe(false);
    expect(rows[0].category).toBe('groceries'); // biggest this month first
  });

  it('has nothing to compare against in the first tracked month', () => {
    const rows = categoryTrends([tx({ date: '2026-12-03', amount: 50 })], '2026-12');
    expect(rows).toEqual([{ category: 'food', current: 50, average: 0, changePercent: null }]);
  });
});
