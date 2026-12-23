import { SETTLEMENT_CATEGORY } from '@/features/expenses/types';
import { transaction } from '@/test-utils/render';
import { equalShares, incomeAmount, ownAmount, personBalances, personKey, shareProblem, spentAmount } from '../split';

const dinner = transaction({
  id: 'dinner',
  amount: 1200,
  date: '2026-12-20',
  split: [
    { name: 'Arun', amount: 300 },
    { name: 'Priya', amount: 300 },
    { name: 'Karthik', amount: 300 },
  ],
});
const movie = transaction({ id: 'movie', amount: 600, date: '2026-12-21', split: [{ name: ' arun ', amount: 300 }] });
const arunPaid = transaction({
  id: 'arun-paid',
  kind: 'income',
  amount: 450,
  category: SETTLEMENT_CATEGORY,
  date: '2026-12-22',
  settledWith: 'Arun',
});
const salary = transaction({ id: 'salary', kind: 'income', amount: 50000, category: 'salary' });

describe('what counts as spent and as income', () => {
  it('counts only your share of a split bill as spending', () => {
    expect(ownAmount(dinner)).toBe(300);
    expect(spentAmount(dinner)).toBe(300);
    expect(spentAmount(transaction({ id: 'tea', amount: 40 }))).toBe(40);
  });

  it('does not count a friend paying back as income', () => {
    expect(incomeAmount(arunPaid)).toBe(0);
    expect(incomeAmount(salary)).toBe(50000);
    expect(spentAmount(salary)).toBe(0);
  });
});

describe('equalShares', () => {
  it('splits evenly and keeps the leftover paisa with the payer', () => {
    expect(equalShares(1200, 3)).toEqual([300, 300, 300]);
    const shares = equalShares(1000, 2); // 333.33 each for them, 333.34 for you
    expect(shares).toEqual([333.33, 333.33]);
    expect(1000 - shares[0] - shares[1]).toBeCloseTo(333.34, 2);
  });

  it('returns nothing without people or an amount', () => {
    expect(equalShares(1200, 0)).toEqual([]);
    expect(equalShares(0, 2)).toEqual([]);
  });
});

describe('shareProblem', () => {
  it('needs a name and an amount for everyone, and no more than the bill', () => {
    expect(shareProblem(1200, [{ name: 'Arun', amount: 300 }])).toBeNull();
    expect(shareProblem(1200, [{ name: ' ', amount: 300 }])).toBe('name');
    expect(shareProblem(1200, [{ name: 'Arun', amount: 0 }])).toBe('amount');
    expect(
      shareProblem(500, [
        { name: 'Arun', amount: 300 },
        { name: 'Priya', amount: 300 },
      ]),
    ).toBe('tooMuch');
    // paying for everyone else is fine: your share is 0
    expect(
      shareProblem(600, [
        { name: 'Arun', amount: 300 },
        { name: 'Priya', amount: 300 },
      ]),
    ).toBeNull();
  });
});

describe('personBalances', () => {
  const people = personBalances([dinner, movie, arunPaid, salary]);

  it('treats differently typed names as one person', () => {
    expect(personKey(' ARUN  ')).toBe('arun');
    expect(people.filter((person) => person.key === 'arun')).toHaveLength(1);
  });

  it('adds shares, subtracts what was paid back, and keeps the history newest first', () => {
    const arun = people.find((person) => person.key === 'arun')!;
    expect(arun).toMatchObject({ shared: 600, paidBack: 450, balance: 150, name: 'Arun' });
    expect(arun.entries.map((entry) => [entry.transaction.id, entry.change])).toEqual([
      ['arun-paid', -450],
      ['movie', 300],
      ['dinner', 300],
    ]);
  });

  it('sorts whoever owes most first and settled people last', () => {
    const settled = transaction({
      id: 'karthik-paid',
      kind: 'income',
      amount: 300,
      date: '2026-12-23',
      settledWith: 'Karthik',
    });
    const order = personBalances([dinner, movie, arunPaid, settled]).map((person) => [person.name, person.balance]);
    expect(order).toEqual([
      ['Priya', 300],
      ['Arun', 150],
      ['Karthik', 0],
    ]);
  });
});
