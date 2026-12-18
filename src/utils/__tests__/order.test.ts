import { byCreatedAt, compareText, sortByCreatedAt } from '../order';

describe('compareText', () => {
  it('orders by code units, so ISO timestamps sort chronologically', () => {
    expect(compareText('2026-12-01T09:00:00.000Z', '2026-12-01T10:00:00.000Z')).toBeLessThan(0);
    expect(compareText('b', 'a')).toBeGreaterThan(0);
    expect(compareText('same', 'same')).toBe(0);
  });
});

describe('sortByCreatedAt', () => {
  const newest = { id: 'c', createdAt: '2026-12-02T00:00:00.000Z' };
  const second = { id: 'b', createdAt: '2026-12-01T00:00:00.000Z' };
  const first = { id: 'a', createdAt: '2026-12-01T00:00:00.000Z' }; // same instant as `second`
  const restored = { id: 'restored', createdAt: '' }; // a record without the field: shown first, never hidden
  const rows = [newest, second, first, restored];

  it('sorts oldest first, breaks ties by id and keeps rows that lack the field', () => {
    expect(sortByCreatedAt(rows).map((row) => row.id)).toEqual(['restored', 'a', 'b', 'c']);
  });

  it('returns a copy and leaves the input alone', () => {
    const copy = sortByCreatedAt(rows);
    expect(copy).not.toBe(rows);
    expect(rows[0]).toBe(newest);
  });

  it('is a stable comparator: equal rows compare as 0', () => {
    expect(byCreatedAt(second, { ...second })).toBe(0);
  });
});
