import type { AccountBalance } from '@/features/accounts/balances';
import type { AccountType } from '@/features/accounts/types';
import { summarizeBalances } from '../balanceSummary';

function row(type: AccountType, balance: number): AccountBalance {
  return { account: { id: `${type}-${balance}`, type } as AccountBalance['account'], balance, inflow: 0, outflow: 0 };
}

describe('summarizeBalances', () => {
  it('splits money held from card dues and keeps the old net as the total', () => {
    const summary = summarizeBalances([
      row('bank', 42000),
      row('cash', 1500.25),
      row('card', -12000.1),
      row('card', 500),
    ]);
    expect(summary).toEqual({ inAccounts: 43500.25, cardDues: 11500.1, net: 32000.15, hasCards: true, belowZero: 0 });
  });

  it('counts cash, bank and wallet accounts below zero, never cards, and ignores paise noise', () => {
    const summary = summarizeBalances([row('bank', -5000), row('wallet', -0.004), row('cash', -20), row('card', -900)]);
    expect(summary.belowZero).toBe(2);
    expect(summary.hasCards).toBe(true);
  });

  it('reads as plain zeros with no accounts', () => {
    expect(summarizeBalances([])).toEqual({ inAccounts: 0, cardDues: 0, net: 0, hasCards: false, belowZero: 0 });
  });
});
