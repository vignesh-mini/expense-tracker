import type { Transaction } from '@/features/expenses/types';
import { addTag, allTags, cleanTag, tagDetail } from '../tags';

function tx(id: string, overrides: Partial<Transaction>): Transaction {
  return {
    id,
    kind: 'expense',
    title: id,
    amount: 0,
    category: 'food',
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

const trip = [
  tx('hotel', { amount: 8000, category: 'shopping', date: '2026-11-20', tags: ['goa trip'] }),
  tx('fuel', { amount: 3000, category: 'petrol', date: '2026-11-19', tags: ['Goa trip', 'Car'] }),
  // a dinner split with two friends: only your third counts
  tx('dinner', {
    amount: 3000,
    category: 'food',
    date: '2026-11-21',
    tags: ['Goa Trip '],
    split: [
      { name: 'Arun', amount: 1000 },
      { name: 'Divya', amount: 1000 },
    ],
  }),
  tx('refund', { kind: 'income', amount: 500, category: 'refund', date: '2026-11-22', tags: ['goa trip'] }),
  tx('atm', { kind: 'transfer', amount: 2000, category: 'transfer', date: '2026-11-19', tags: ['Goa trip'] }),
  tx('service', { amount: 1500, category: 'other', date: '2026-12-05', tags: ['car'] }),
];

describe('cleanTag and addTag', () => {
  it('tidies what was typed and refuses the same tag twice', () => {
    expect(cleanTag('  Goa   trip ')).toBe('Goa trip');
    expect(addTag(['Goa trip'], 'goa TRIP')).toEqual(['Goa trip']);
    expect(addTag(['Goa trip'], ' Office ')).toEqual(['Goa trip', 'Office']);
    expect(addTag([], '   ')).toEqual([]);
  });
});

describe('allTags', () => {
  it('groups tags by key, keeps the latest spelling and counts your share only', () => {
    expect(allTags(trip)).toEqual([
      { key: 'car', name: 'car', count: 2, spent: 4500, income: 0, from: '2026-11-19', to: '2026-12-05' },
      {
        key: 'goa trip',
        name: 'goa trip',
        count: 5,
        spent: 12000, // 8,000 + 3,000 + your 1,000 of the dinner; the transfer is neither
        income: 500,
        from: '2026-11-19',
        to: '2026-11-22',
      },
    ]);
  });
});

describe('tagDetail', () => {
  it('breaks a tag down by category, with its days and entries', () => {
    const detail = tagDetail(trip, 'goa trip');
    expect(detail?.days).toBe(4);
    expect(detail?.byCategory).toEqual([
      { category: 'shopping', total: 8000, percent: 67 },
      { category: 'petrol', total: 3000, percent: 25 },
      { category: 'food', total: 1000, percent: 8 },
    ]);
    expect(detail?.entries.map((e) => e.id)).toEqual(['refund', 'dinner', 'hotel', 'fuel', 'atm']);
  });

  it('is null for a tag no entry carries', () => {
    expect(tagDetail(trip, 'wedding')).toBeNull();
  });
});
