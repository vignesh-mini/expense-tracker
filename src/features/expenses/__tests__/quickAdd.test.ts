import { account, transaction } from '@/test-utils/render';
import { parseQuickAdd, type QuickAddContext } from '../quickAdd';

const context: QuickAddContext = {
  accounts: [
    account('cash', 'cash', 0, 'Cash'),
    { ...account('indian', 'bank', 0, 'Indian Bank'), lastDigits: '1823' },
    { ...account('kotak', 'bank', 0, 'KOTAK'), lastDigits: '0023' },
    { ...account('bob', 'card', 0, 'BOBCARD One'), lastDigits: '9909' },
    account('gpay', 'wallet', 0, 'Paytm wallet'),
  ],
  transactions: [transaction({ id: 'old', title: 'Auto', category: 'transport' })],
  today: '2026-12-24',
};

describe('parseQuickAdd', () => {
  it('reads a name, an amount and an account by its type word', () => {
    expect(parseQuickAdd('tea 20 cash', context)).toEqual({
      kind: 'expense',
      title: 'tea',
      amount: 20,
      category: 'food',
      accountId: 'cash',
      date: '2026-12-24',
    });
  });

  it('finds an account by the start of its name or its last digits', () => {
    expect(parseQuickAdd('petrol 500 bob', context)).toMatchObject({
      accountId: 'bob',
      category: 'petrol',
      title: 'petrol',
    });
    expect(parseQuickAdd('rent 12k 1823', context)).toMatchObject({
      accountId: 'indian',
      amount: 12000,
      title: 'rent',
    });
    expect(parseQuickAdd('lunch 1.5k kotak', context)).toMatchObject({ accountId: 'kotak', amount: 1500 });
    // "upi" picks the one wallet account
    expect(parseQuickAdd('auto 80 upi', context)).toMatchObject({ accountId: 'gpay' });
  });

  it('reads income from a + and a day word', () => {
    expect(parseQuickAdd('+50000 salary kotak', context)).toMatchObject({
      kind: 'income',
      amount: 50000,
      title: 'salary',
      category: 'other_income',
      accountId: 'kotak',
    });
    expect(parseQuickAdd('lunch ₹1,250 nethu', context)).toMatchObject({ amount: 1250, date: '2026-12-23' });
    expect(parseQuickAdd('dinner 300 yesterday', context)?.date).toBe('2026-12-23');
  });

  it('takes the category you used last time for the same name', () => {
    expect(parseQuickAdd('auto 60', context)).toMatchObject({ category: 'transport', accountId: null });
  });

  it('matches only the first word of an account name', () => {
    expect(parseQuickAdd('bank charges 50', context)).toMatchObject({ accountId: null, title: 'bank charges' });
    expect(parseQuickAdd('tea one 20', context)).toMatchObject({ accountId: null, title: 'tea one' });
  });

  it('keeps a second number and unknown words in the name, and needs an amount', () => {
    expect(parseQuickAdd('2 samosa 30', context)).toMatchObject({ amount: 2, title: 'samosa 30' });
    expect(parseQuickAdd('tea at the stall', context)).toBeNull();
    expect(parseQuickAdd('   ', context)).toBeNull();
  });
});
