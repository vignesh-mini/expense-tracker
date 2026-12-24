import { netWorthHistory } from '@/features/accounts/netWorthHistory';
import type { Account } from '@/features/accounts/types';
import type { Transaction } from '@/features/expenses/types';
import { holdingsAtCost, portfolio, summarizeHolding } from '../math';
import type { Holding } from '../types';

const TODAY = '2026-12-24';

const fund: Holding = {
  id: 'nifty',
  name: 'Nifty index fund',
  type: 'mutualFund',
  startingInvested: 50000,
  currentValue: 82000,
  valueDate: '2026-12-20',
  note: '',
  closed: false,
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: '',
};

function tx(id: string, overrides: Partial<Transaction>): Transaction {
  return {
    id,
    kind: 'expense',
    title: id,
    amount: 0,
    category: 'investment',
    date: '2026-10-05',
    note: '',
    accountId: 'bank',
    toAccountId: null,
    recurringId: null,
    loanId: null,
    goalId: null,
    holdingId: 'nifty',
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

const sips = [
  tx('sip1', { amount: 10000, date: '2026-10-05' }),
  tx('sip2', { amount: 10000, date: '2026-11-05' }),
  tx('sip3', { amount: 10000, date: '2026-12-05' }),
  tx('redeem', { kind: 'income', amount: 5000, category: 'other_income', date: '2026-12-10' }),
];

describe('summarizeHolding', () => {
  it('adds money in, counts money out and works out the gain on what is left', () => {
    const summary = summarizeHolding(fund, sips, TODAY);
    expect(summary).toMatchObject({
      invested: 80000, // 50,000 already in + three SIPs
      withdrawn: 5000,
      value: 82000,
      gain: 7000, // 82,000 + 5,000 − 80,000
      gainPercent: 8.8,
      valueAge: 4,
      stale: false,
    });
    expect(summary.entries.map((e) => e.id)).toEqual(['redeem', 'sip3', 'sip2', 'sip1']);
  });

  it('asks for a new value after a month, and has no percentage with nothing invested', () => {
    expect(summarizeHolding({ ...fund, valueDate: '2026-11-01' }, [], TODAY).stale).toBe(true);
    expect(summarizeHolding({ ...fund, startingInvested: 0, currentValue: 0 }, [], TODAY).gainPercent).toBeNull();
  });
});

describe('portfolio', () => {
  it('adds the open holdings, with the mix by type, leaving closed ones out', () => {
    const gold: Holding = { ...fund, id: 'gold', type: 'gold', startingInvested: 20000, currentValue: 18000 };
    const sold: Holding = { ...fund, id: 'old', closed: true, currentValue: 999999 };
    const result = portfolio([
      summarizeHolding(fund, sips, TODAY),
      summarizeHolding(gold, [], TODAY),
      summarizeHolding(sold, [], TODAY),
    ]);
    expect(result).toMatchObject({ invested: 100000, value: 100000, gain: 5000, gainPercent: 5, staleCount: 0 });
    expect(result.allocation).toEqual([
      { type: 'mutualFund', value: 82000, percent: 82 },
      { type: 'gold', value: 18000, percent: 18 },
    ]);
  });
});

describe('holdings in the net worth history', () => {
  const byHolding = new Map([['nifty', sips]]);

  it('counts a holding at cost in past months, from when it was added', () => {
    expect(holdingsAtCost([fund], byHolding, '2026-08-31')).toBe(0); // not added yet
    expect(holdingsAtCost([fund], byHolding, '2026-10-31')).toBe(60000);
    expect(holdingsAtCost([fund], byHolding, '2026-12-24')).toBe(75000); // after the 5,000 out
  });

  it('puts today at the typed value, so the last point matches Home', () => {
    const bank: Account = {
      id: 'bank',
      name: 'Bank',
      type: 'bank',
      openingBalance: 100000,
      createdAt: '',
      updatedAt: '',
    };
    const points = netWorthHistory({
      accounts: [bank],
      transactions: sips,
      loans: [],
      paymentsByLoan: new Map(),
      today: TODAY,
      months: null,
      holdings: { items: [fund], entriesByHolding: byHolding, todayValue: 82000 },
    });
    expect(points.map((p) => [p.month, p.accounts, p.investments, p.netWorth])).toEqual([
      ['2026-10', 90000, 60000, 150000],
      ['2026-11', 80000, 70000, 150000], // a SIP moves money from the bank into the fund: no change
      ['2026-12', 75000, 82000, 157000], // today: the typed value
    ]);
  });
});
