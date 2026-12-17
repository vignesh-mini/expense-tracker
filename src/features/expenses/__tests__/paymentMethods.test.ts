import type { AccountType } from '@/features/accounts/types';
import { methodOf, summarizeByMethod } from '../paymentMethods';
import type { Transaction } from '../types';

const types: Record<string, AccountType> = { a1: 'card', a2: 'cash', a3: 'bank' };

function entry(id: string, accountId: string | null, amount: number, kind: Transaction['kind'] = 'expense') {
  return { id, accountId, amount, kind } as Transaction;
}

describe('paymentMethods', () => {
  it('maps an entry to its account type, or none when untracked or the account is gone', () => {
    expect(methodOf(entry('1', 'a1', 10), types)).toBe('card');
    expect(methodOf(entry('2', null, 10), types)).toBe('none');
    expect(methodOf(entry('3', 'deleted', 10), types)).toBe('none');
  });

  it('totals spending per method, biggest first, ignoring income and transfers', () => {
    const rows = summarizeByMethod(
      [
        entry('1', 'a1', 500),
        entry('2', 'a1', 250),
        entry('3', 'a2', 100),
        entry('4', null, 900),
        entry('5', 'a3', 5000, 'income'),
        entry('6', 'a3', 700, 'transfer'),
      ],
      types,
    );
    expect(rows).toEqual([
      { key: 'none', total: 900, count: 1 },
      { key: 'card', total: 750, count: 2 },
      { key: 'cash', total: 100, count: 1 },
    ]);
  });
});
