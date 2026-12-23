import { addDays } from '@/features/recurring/schedule';
import { transaction } from '@/test-utils/render';
import { PICK_LIMIT, PICK_WINDOW_DAYS, quickPicks } from '../quickPicks';

const TODAY = '2026-12-23';
const tea = (id: string, date: string, extra = {}) =>
  transaction({ id, title: 'Tea', amount: 20, category: 'food', date, accountId: 'cash', ...extra });

describe('quickPicks', () => {
  it('offers an entry made at least twice, with the latest spelling and account', () => {
    const picks = quickPicks(
      [tea('a', '2026-12-01'), tea('b', '2026-12-20', { title: ' tea ', accountId: 'upi' })],
      'expense',
      TODAY,
    );
    expect(picks).toEqual([
      expect.objectContaining({ title: 'tea', amount: 20, category: 'food', accountId: 'upi', count: 2 }),
    ]);
  });

  it('ignores one-offs and entries older than the window', () => {
    const old = addDays(TODAY, -(PICK_WINDOW_DAYS + 1)); // one day outside the window
    expect(quickPicks([tea('a', old), tea('b', '2026-12-20')], 'expense', TODAY)).toEqual([]);
    expect(quickPicks([tea('a', '2026-12-20')], 'expense', TODAY)).toEqual([]);
  });

  it('treats a different amount or category as a different entry', () => {
    const picks = quickPicks(
      [tea('a', '2026-12-01'), tea('b', '2026-12-02'), tea('c', '2026-12-03', { amount: 25 })],
      'expense',
      TODAY,
    );
    expect(picks.map((pick) => pick.amount)).toEqual([20]);
  });

  it('leaves out rule entries, loan payments, goals, split bills, pay-backs and the other kind', () => {
    const linked = [
      { recurringId: 'r' },
      { loanId: 'l' },
      { goalId: 'g' },
      { split: [{ name: 'Arun', amount: 10 }] },
    ].flatMap((extra, i) => [tea(`x${i}`, '2026-12-01', extra), tea(`y${i}`, '2026-12-02', extra)]);
    expect(quickPicks(linked, 'expense', TODAY)).toEqual([]);
    expect(quickPicks([tea('a', '2026-12-01'), tea('b', '2026-12-02')], 'income', TODAY)).toEqual([]);
  });

  it('puts the most frequent first, then the most recent, and stops at the limit', () => {
    const items = [
      tea('a', '2026-12-01'),
      tea('b', '2026-12-02'),
      tea('c', '2026-12-03'),
      ...Array.from({ length: PICK_LIMIT + 2 }, (_, i) => [
        transaction({ id: `p${i}a`, title: `Item ${i}`, amount: 100 + i, date: '2026-12-10' }),
        transaction({ id: `p${i}b`, title: `Item ${i}`, amount: 100 + i, date: `2026-12-1${i % 10}` }),
      ]).flat(),
    ];
    const picks = quickPicks(items, 'expense', TODAY);
    expect(picks).toHaveLength(PICK_LIMIT);
    expect(picks[0].title).toBe('Tea'); // three times beats twice
  });
});
