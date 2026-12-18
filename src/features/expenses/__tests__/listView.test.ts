import { filterSections } from '../listView';
import type { Transaction } from '../types';

function entry(id: string, amount: number, kind: Transaction['kind'] = 'expense', title = id) {
  return { id, amount, kind, title } as Transaction;
}

const sections = [
  { date: '2026-12-18', total: 1, income: 1, data: [entry('a', 0.02), entry('b', 64.07), entry('c', 5000, 'income')] },
  { date: '2026-12-17', total: 1, income: 1, data: [entry('d', 35.91), entry('e', 700, 'transfer')] },
  { date: '2026-12-16', total: 1, income: 1, data: [entry('f', 1000, 'income')] },
];

describe('filterSections', () => {
  it('totals only the rows that survive the filter, rounded to paise', () => {
    const kept = filterSections(sections, (item) => item.kind === 'expense');
    expect(kept.map((section) => section.date)).toEqual(['2026-12-18', '2026-12-17']);
    expect(kept[0]).toMatchObject({ total: 64.09, income: 0, count: 2 });
    expect(kept[0].data.map((item) => item.id)).toEqual(['a', 'b']);
    expect(kept[1]).toMatchObject({ total: 35.91, income: 0, count: 1 });
  });

  it('keeps spent and received apart and ignores transfers in both', () => {
    const [today, yesterday, before] = filterSections(sections, () => true);
    expect(today).toMatchObject({ total: 64.09, income: 5000, count: 3 });
    expect(yesterday).toMatchObject({ total: 35.91, income: 0, count: 2 });
    expect(before).toMatchObject({ total: 0, income: 1000, count: 1 });
  });

  it('drops a section with nothing left and passes the other fields through', () => {
    const categories = [
      { category: 'food', icon: 'fast-food-outline', data: [entry('a', 10, 'expense', 'Lunch')] },
      { category: 'fuel', icon: 'car-outline', data: [entry('b', 20, 'expense', 'Petrol')] },
    ];
    const kept = filterSections(categories, (item) => item.title.includes('Pet'));
    expect(kept).toHaveLength(1);
    expect(kept[0]).toMatchObject({ category: 'fuel', icon: 'car-outline', total: 20, count: 1 });
    expect(filterSections(sections, () => false)).toEqual([]);
  });

  it('never mutates the selector output', () => {
    const before = JSON.stringify(sections);
    filterSections(sections, (item) => item.kind === 'income');
    expect(JSON.stringify(sections)).toBe(before);
  });
});
