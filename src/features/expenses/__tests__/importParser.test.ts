/**
 * The parser is pure, so a test is a string in and an array out. No mocks,
 * no store, no Firebase. That was the point of keeping it that way (lesson 14).
 */
import { parseExpenseNotes, planImport } from '../importParser';
import type { Transaction } from '../types';

const NOTES = `Month of December
Dec --> 5
Gold loan -- 11500
Fruits -- 150 + 190
Hospital -- fee -- 250
Total -- 12090

Dec --> 6
Veggies -- 585
Total -- 1000`;

describe('parseExpenseNotes', () => {
  it('turns day headers and item lines into dated expenses', () => {
    const result = parseExpenseNotes(NOTES, { today: '2026-12-11' });

    expect(result.items).toHaveLength(4);
    expect(result.items[0]).toMatchObject({ kind: 'expense', title: 'Gold loan', amount: 11500, date: '2026-12-05' });
    expect(result.month).toBe('2026-12');
    expect(result.total).toBe(11500 + 340 + 250 + 585);
  });

  it('sums "150 + 190" and keeps the breakdown as the note', () => {
    const fruits = parseExpenseNotes(NOTES, { today: '2026-12-11' }).items[1];
    expect(fruits).toMatchObject({ title: 'Fruits', amount: 340, note: '150 + 190' });
  });

  it('joins extra "--" segments into the title', () => {
    const hospital = parseExpenseNotes(NOTES, { today: '2026-12-11' }).items[2];
    expect(hospital).toMatchObject({ title: 'Hospital - fee', amount: 250 });
  });

  it('reports a Total that disagrees with the items, and only that one', () => {
    const { warnings } = parseExpenseNotes(NOTES, { today: '2026-12-11' });
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('2026-12-06');
    expect(warnings[0]).toContain('585');
  });

  it('assumes a month later than today belongs to last year', () => {
    const { items } = parseExpenseNotes('Dec --> 1\nTea -- 20', { today: '2027-01-10' });
    expect(items[0]?.date).toBe('2026-12-01');
  });

  it('never throws on junk; it warns and keeps going', () => {
    const { items, warnings } = parseExpenseNotes('Dec --> 1\nnonsense line\nTea -- 20\nSnack -- abc', {
      today: '2026-12-11',
    });
    expect(items).toHaveLength(1);
    expect(warnings).toHaveLength(2);
  });
});

function stored(overrides: Partial<Transaction>): Transaction {
  return {
    id: 'x',
    kind: 'expense',
    title: 'Milk',
    amount: 30,
    category: 'groceries',
    date: '2026-12-05',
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

describe('planImport', () => {
  it('replaces a row that matches an existing day + title, case-insensitively', () => {
    const { items } = parseExpenseNotes('Dec --> 5\nmilk -- 32', { today: '2026-12-11' });
    const plan = planImport(items, [stored({ id: 'm1', title: 'Milk' })]);

    expect(plan.adds).toHaveLength(0);
    expect(plan.updates).toEqual([{ id: 'm1', changes: items[0] }]);
    expect(plan.kinds).toEqual(['replace']);
  });

  it('pairs the n-th duplicate title with the n-th stored row, then adds the rest', () => {
    const { items } = parseExpenseNotes('Dec --> 5\nSnacks -- 60\nSnacks -- 75\nSnacks -- 10', {
      today: '2026-12-11',
    });
    const plan = planImport(items, [stored({ id: 's1', title: 'Snacks' }), stored({ id: 's2', title: 'Snacks' })]);

    expect(plan.updates.map((update) => update.id)).toEqual(['s1', 's2']);
    expect(plan.adds).toHaveLength(1);
    expect(plan.kinds).toEqual(['replace', 'replace', 'add']);
  });

  it('never replaces income or transfers, and keeps the stored loan link on a replace', () => {
    const { items } = parseExpenseNotes(['Dec --> 5', 'Salary -- 500', 'EMI -- 900'].join(String.fromCharCode(10)), {
      today: '2026-12-11',
    });
    const plan = planImport(items, [
      stored({ id: 'i1', title: 'Salary', kind: 'income' }),
      stored({ id: 'e1', title: 'EMI', loanId: 'loan-1' }),
    ]);

    expect(plan.kinds).toEqual(['add', 'replace']);
    expect(plan.updates[0].changes.loanId).toBe('loan-1');
  });
});
