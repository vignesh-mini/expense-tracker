import type { Transaction } from '@/features/expenses/types';
import type { AccountBalance } from '../balances';
import { emergencyFund, monthlyLiving } from '../emergencyFund';
import type { Account } from '../types';

function acc(id: string, type: Account['type'], balance: number, extra: Partial<Account> = {}): AccountBalance {
  return {
    account: { id, name: id, type, openingBalance: 0, createdAt: '', updatedAt: '', ...extra },
    balance,
    inflow: 0,
    outflow: 0,
  };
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

const spending = [
  spend('aug', 99999, '2026-08-10'), // more than three months back: not averaged
  spend('sep', 30000, '2026-09-10'),
  spend('oct', 40000, '2026-10-10'),
  spend('nov', 20000, '2026-11-10'),
  spend('dec', 5000, '2026-12-02'), // the running month: left out
];

describe('monthlyLiving', () => {
  it('averages the last three full months', () => {
    expect(monthlyLiving(spending, '2026-12-24')).toEqual({ average: 30000, months: 3 });
  });

  it('averages only the months already tracked, and needs one full month', () => {
    expect(monthlyLiving([spend('nov', 24000, '2026-11-20'), spend('dec', 100, '2026-12-01')], '2026-12-24')).toEqual({
      average: 24000,
      months: 1,
    });
    expect(monthlyLiving([spend('dec', 100, '2026-12-01')], '2026-12-24')).toBeNull();
    expect(monthlyLiving([], '2026-12-24')).toBeNull();
  });
});

describe('emergencyFund', () => {
  const balances = [
    acc('bank', 'bank', 100000),
    acc('cash', 'cash', 5000),
    acc('upi', 'wallet', 2000),
    acc('card', 'card', -40000), // a debt, never emergency money
    acc('fd', 'bank', 200000, { emergency: false }), // locked away, switched off
  ];

  it('counts reachable money and how many months of living it covers', () => {
    const fund = emergencyFund(balances, spending, '2026-12-24');
    expect(fund.accounts.map((row) => row.account.id)).toEqual(['bank', 'cash', 'upi']);
    expect(fund).toMatchObject({
      liquid: 107000,
      monthly: 30000,
      monthsCovered: 3.5, // 3.566… rounded DOWN
      target: 6,
      targetAmount: 180000,
      shortBy: 73000,
      status: 'building',
    });
  });

  it('is ready at the target and low under a month', () => {
    expect(emergencyFund(balances, spending, '2026-12-24', 3).status).toBe('ready');
    expect(emergencyFund([acc('bank', 'bank', 20000)], spending, '2026-12-24')).toMatchObject({
      monthsCovered: 0.6,
      status: 'low',
    });
  });

  it('never counts below zero, and has no meter before a full month', () => {
    expect(emergencyFund([acc('bank', 'bank', -5000)], spending, '2026-12-24').liquid).toBe(0);
    expect(emergencyFund(balances, [], '2026-12-24')).toMatchObject({
      monthly: null,
      monthsCovered: null,
      status: null,
    });
  });
});
