import type { Transaction } from '@/features/expenses/types';
import { computeBalances, openingForBalance } from '../balances';
import type { Account } from '../types';

const cash: Account = { id: 'cash', name: 'Cash', type: 'cash', openingBalance: 1000, createdAt: '', updatedAt: '' };
const bank: Account = { id: 'bank', name: 'Bank', type: 'bank', openingBalance: 50000, createdAt: '', updatedAt: '' };
const card: Account = { id: 'card', name: 'Card', type: 'card', openingBalance: 0, createdAt: '', updatedAt: '' };

function tx(overrides: Partial<Transaction>): Transaction {
  return {
    id: 't',
    kind: 'expense',
    title: '',
    amount: 0,
    category: 'other',
    date: '2026-12-01',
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

describe('computeBalances', () => {
  it('starts every account at its opening balance', () => {
    const rows = computeBalances([cash, bank], []);
    expect(rows.map((row) => row.balance)).toEqual([1000, 50000]);
  });

  it('subtracts expenses and adds income on the named account', () => {
    const rows = computeBalances(
      [cash, bank],
      [
        tx({ kind: 'expense', amount: 300, accountId: 'cash' }),
        tx({ kind: 'income', amount: 40000, accountId: 'bank' }),
      ],
    );
    expect(rows[0]).toMatchObject({ balance: 700, outflow: 300 });
    expect(rows[1]).toMatchObject({ balance: 90000, inflow: 40000 });
  });

  it('moves a transfer from one account to the other without counting it as in or out overall', () => {
    const rows = computeBalances(
      [cash, bank],
      [tx({ kind: 'transfer', amount: 2000, accountId: 'bank', toAccountId: 'cash' })],
    );
    expect(rows[0].balance).toBe(3000);
    expect(rows[1].balance).toBe(48000);
    expect(rows[0].balance + rows[1].balance).toBe(51000); // net worth unchanged
  });

  it('lets a credit card go negative: that is money owed', () => {
    const rows = computeBalances([card], [tx({ kind: 'expense', amount: 1500, accountId: 'card' })]);
    expect(rows[0].balance).toBe(-1500);
  });

  it('ignores transactions with no account or a deleted account', () => {
    const rows = computeBalances(
      [cash],
      [tx({ kind: 'expense', amount: 99, accountId: null }), tx({ kind: 'expense', amount: 99, accountId: 'gone' })],
    );
    expect(rows[0].balance).toBe(1000);
  });
});

describe('openingForBalance', () => {
  it("finds the opening that makes today's balance match the bank app", () => {
    // Opened at 0, ₹1,86,191.05 went out and nothing came in: the app shows −1,86,191.05.
    const row = { account: bank, balance: -186191.05, inflow: 0, outflow: 186191.05 };
    const opening = openingForBalance(row, 25000);
    expect(opening).toBe(211191.05);
    expect(opening + row.inflow - row.outflow).toBeCloseTo(25000, 2);
  });

  it('sets a card from what is owed now: owing 2,122 is a balance of −2,122', () => {
    const row = { account: card, balance: -2122, inflow: 500, outflow: 2622 };
    expect(openingForBalance(row, -2122)).toBe(0);
    expect(openingForBalance(row, 0)).toBe(2122);
  });
});
