import type { Transaction } from '@/features/expenses/types';
import { findAnomalies, type Anomaly } from '../anomalies';

// Each test looks at one kind; the same data can rightly trip the other too.
const pace = (list: Anomaly[]) => list.filter((a) => a.kind === 'pace');
const big = (list: Anomaly[]) => list.filter((a) => a.kind === 'big');

function tx(id: string, amount: number, date: string, category = 'food'): Transaction {
  return {
    id,
    kind: 'expense',
    title: id,
    amount,
    category,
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

// Food: ₹3,000 by the 18th in each of Sep, Oct, Nov (plus spending after the 18th that must not count).
const history = ['2026-09', '2026-10', '2026-11'].flatMap((month, i) => [
  tx(`a${i}`, 1000, `${month}-03`),
  tx(`b${i}`, 2000, `${month}-15`),
  tx(`c${i}`, 5000, `${month}-25`),
]);

describe('pace', () => {
  it('flags a category well above what the last months spent by the same day', () => {
    const now = [tx('d1', 3000, '2026-12-02'), tx('d2', 2000, '2026-12-17')];
    const [found] = pace(findAnomalies([...history, ...now], '2026-12-18'));
    expect(found).toEqual({
      kind: 'pace',
      key: 'pace|2026-12|food',
      category: 'food',
      spent: 5000,
      usual: 3000,
      percentAbove: 67,
    });
  });

  it('stays quiet below 40% or under ₹500 extra, and before the 5th', () => {
    expect(pace(findAnomalies([...history, tx('d', 4000, '2026-12-02')], '2026-12-18'))).toEqual([]); // +33%
    const small = ['2026-09', '2026-10', '2026-11'].map((m, i) => tx(`s${i}`, 200, `${m}-02`, 'fruits'));
    expect(pace(findAnomalies([...small, tx('f', 600, '2026-12-02', 'fruits')], '2026-12-18'))).toEqual([]); // +₹400
    expect(pace(findAnomalies([...history, tx('d', 9000, '2026-12-02')], '2026-12-04'))).toEqual([]);
  });

  it('averages only the months already tracked and ignores a new category', () => {
    const oneMonth = [tx('n1', 1000, '2026-11-03'), tx('n2', 2000, '2026-11-15')];
    expect(pace(findAnomalies([...oneMonth, tx('d', 4500, '2026-12-10')], '2026-12-18'))).toMatchObject([
      { kind: 'pace', usual: 3000, spent: 4500 },
    ]);
    expect(pace(findAnomalies([...history, tx('g', 8000, '2026-12-10', 'gadgets')], '2026-12-18'))).toEqual([]);
  });
});

describe('big', () => {
  const usual = Array.from({ length: 6 }, (_, i) => tx(`u${i}`, 400, `2026-11-${String(10 + i * 3).padStart(2, '0')}`));

  it('flags a recent entry three times the usual amount and at least ₹2,000', () => {
    const party = tx('party', 3600, '2026-12-16');
    expect(big(findAnomalies([...usual, party], '2026-12-18'))).toEqual([
      { kind: 'big', key: 'big|party', transaction: party, typical: 400 },
    ]);
  });

  it('ignores old entries, small ones and categories without enough history', () => {
    expect(big(findAnomalies([...usual, tx('old', 3600, '2026-12-05')], '2026-12-18'))).toEqual([]);
    expect(big(findAnomalies([...usual, tx('meal', 1100, '2026-12-16')], '2026-12-18'))).toEqual([]);
    expect(big(findAnomalies([...usual.slice(0, 4), tx('party', 3600, '2026-12-16')], '2026-12-18'))).toEqual([]);
  });
});
