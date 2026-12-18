import { methodOf, payerLabel, summarizeByMethod, type PayingAccount } from '../paymentMethods';
import type { Transaction } from '../types';

const accounts: Record<string, PayingAccount> = {
  hdfc: { name: 'HDFC Regalia', type: 'card' },
  sbi: { name: 'SBI Card', type: 'card' },
  cash: { name: 'Wallet cash', type: 'cash' },
};

function entry(id: string, accountId: string | null, amount: number, kind: Transaction['kind'] = 'expense') {
  return { id, accountId, amount, kind } as Transaction;
}

describe('paymentMethods', () => {
  it('spells out the type so a card and a bank with the same name read differently', () => {
    expect(payerLabel({ name: 'HDFC', type: 'card' })).toBe('HDFC Credit card');
    expect(payerLabel({ name: 'HDFC', type: 'bank' })).toBe('HDFC Bank');
    expect(payerLabel({ name: 'SBI Card', type: 'card' })).toBe('SBI Card');
    expect(payerLabel({ name: 'Cash', type: 'cash' })).toBe('Cash');
    expect(payerLabel({ name: 'Home', type: 'cash' })).toBe('Home cash');
    expect(payerLabel({ name: 'Paytm', type: 'wallet' })).toBe('Paytm wallet');
  });

  it('maps an entry to its account, or none when untracked or the account is gone', () => {
    expect(methodOf(entry('1', 'hdfc', 10), accounts)).toBe('hdfc');
    expect(methodOf(entry('2', null, 10), accounts)).toBe('none');
    expect(methodOf(entry('3', 'deleted', 10), accounts)).toBe('none');
  });

  it('keeps two credit cards apart, biggest first, ignoring income and transfers', () => {
    const rows = summarizeByMethod(
      [
        entry('1', 'hdfc', 500),
        entry('2', 'hdfc', 250),
        entry('3', 'sbi', 900),
        entry('4', 'cash', 100),
        entry('5', 'hdfc', 5000, 'income'),
        entry('6', 'sbi', 700, 'transfer'),
      ],
      accounts,
    );
    expect(rows).toEqual([
      { key: 'sbi', total: 900, count: 1 },
      { key: 'hdfc', total: 750, count: 2 },
      { key: 'cash', total: 100, count: 1 },
    ]);
  });
});
