import type { Transaction } from '@/features/expenses/types';
import { cardCycle, cardReminders, dueDateFor, isBillDueSoon, statementAfter, statementOnOrBefore } from '../cardCycle';
import type { Account } from '../types';

// Statement on the 25th, due on the 14th of the next month, ₹1,00,000 limit.
const card: Account = {
  id: 'card',
  name: 'HDFC card',
  type: 'card',
  openingBalance: 0,
  statementDay: 25,
  dueDay: 14,
  creditLimit: 100000,
  createdAt: '',
  updatedAt: '',
};

function tx(overrides: Partial<Transaction>): Transaction {
  return {
    id: 't',
    kind: 'expense',
    title: '',
    amount: 0,
    category: 'other',
    date: '2026-12-01',
    note: '',
    accountId: 'card',
    toAccountId: null,
    recurringId: null,
    loanId: null,
    goalId: null,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

const pay = (amount: number, date: string) =>
  tx({ kind: 'transfer', amount, date, accountId: 'bank', toAccountId: 'card', category: 'transfer' });

describe('statement and due dates', () => {
  it('finds the statement on or before a day, and the next one after it', () => {
    expect(statementOnOrBefore(25, '2026-12-24')).toBe('2026-11-25');
    expect(statementOnOrBefore(25, '2026-12-25')).toBe('2026-12-25');
    expect(statementAfter(25, '2026-12-25')).toBe('2027-01-25');
    expect(statementAfter(25, '2026-12-24')).toBe('2026-12-25');
  });

  it('clamps a 31st statement to the end of a short month', () => {
    expect(statementOnOrBefore(31, '2027-02-28')).toBe('2027-02-28');
    expect(statementOnOrBefore(31, '2027-02-27')).toBe('2027-01-31');
    expect(statementAfter(31, '2028-02-10')).toBe('2028-02-29'); // leap year
  });

  it('puts a due day before the statement day in the next month, a later one in the same month', () => {
    expect(dueDateFor('2026-12-25', 14)).toBe('2027-01-14');
    expect(dueDateFor('2026-12-02', 22)).toBe('2026-12-22');
    expect(dueDateFor('2027-01-25', 30)).toBe('2027-01-30');
    expect(dueDateFor('2027-01-31', 30)).toBe('2027-02-28');
  });
});

describe('cardCycle', () => {
  const spends = [
    tx({ amount: 4000, date: '2026-11-20' }), // last cycle → on the 25 Nov statement
    tx({ amount: 1000, date: '2026-11-25' }), // the statement day itself is still on that bill
    tx({ amount: 2500, date: '2026-11-26' }), // this cycle → the next bill
  ];

  it('bills what was owed at the end of the statement day, and the rest goes to the next cycle', () => {
    const result = cardCycle(card, spends, '2026-12-05');
    expect(result.bill).toMatchObject({
      statementDate: '2026-11-25',
      dueDate: '2026-12-14',
      amount: 5000,
      paid: 0,
      remaining: 5000,
      status: 'due',
      daysLeft: 9,
    });
    expect(result.cycle).toEqual({ start: '2026-11-26', end: '2026-12-25', spent: 2500, daysLeft: 20 });
    expect(result.owed).toBe(7500);
  });

  it('counts a bill paid in parts, and calls it paid once the statement is covered', () => {
    const half = cardCycle(card, [...spends, pay(2000, '2026-12-01')], '2026-12-05');
    expect(half.bill).toMatchObject({ paid: 2000, remaining: 3000, status: 'due' });
    expect(half.cycle?.spent).toBe(2500); // a payment does not lower this cycle's spending

    const full = cardCycle(card, [...spends, pay(2000, '2026-12-01'), pay(3000, '2026-12-10')], '2026-12-11');
    expect(full.bill).toMatchObject({ paid: 5000, remaining: 0, status: 'paid' });
  });

  it('is overdue after the due date while anything is left', () => {
    const result = cardCycle(card, spends, '2026-12-16');
    expect(result.bill).toMatchObject({ status: 'overdue', daysLeft: -2, remaining: 5000 });
    expect(isBillDueSoon(result.bill)).toBe(true);
  });

  it('lets a refund lower this cycle and count towards the bill', () => {
    const result = cardCycle(card, [...spends, tx({ kind: 'income', amount: 500, date: '2026-12-02' })], '2026-12-05');
    expect(result.cycle?.spent).toBe(2000);
    expect(result.bill).toMatchObject({ paid: 500, remaining: 4500 });
  });

  it('never asks for more than is owed now', () => {
    // A payment larger than the statement: nothing left on the bill, and owed is just this cycle.
    const result = cardCycle(card, [...spends, pay(6000, '2026-12-01')], '2026-12-05');
    expect(result.bill?.remaining).toBe(0);
    expect(result.owed).toBe(1500);
  });

  it('carries an unpaid old bill into the next statement', () => {
    // Nothing paid for the Nov statement: the Dec statement owes everything.
    const result = cardCycle(card, spends, '2026-12-26');
    expect(result.bill).toMatchObject({ statementDate: '2026-12-25', amount: 7500, dueDate: '2027-01-14' });
  });

  it('says "none" when the statement owed nothing', () => {
    const result = cardCycle(card, [tx({ amount: 900, date: '2026-12-01' })], '2026-12-05');
    expect(result.bill).toMatchObject({ amount: 0, status: 'none' });
    expect(isBillDueSoon(result.bill)).toBe(false);
  });

  it('reports the limit used and available', () => {
    const result = cardCycle(card, spends, '2026-12-05');
    expect(result.limit).toEqual({ total: 100000, available: 92500, used: 0.075 });
  });

  it('shows no cycle, bill or limit until they are set', () => {
    const plain: Account = { ...card, statementDay: null, dueDay: null, creditLimit: null };
    const result = cardCycle(plain, spends, '2026-12-05');
    expect(result).toMatchObject({ cycle: null, bill: null, limit: null, owed: 7500 });
    // Statement day without a due day: the cycle, but no bill.
    const noDue = cardCycle({ ...card, dueDay: null }, spends, '2026-12-05');
    expect(noDue.cycle).not.toBeNull();
    expect(noDue.bill).toBeNull();
  });

  it('counts a cash withdrawal (transfer out of the card) as a charge, and starts from the opening owed', () => {
    const result = cardCycle(
      { ...card, openingBalance: -3000 },
      [tx({ kind: 'transfer', amount: 2000, date: '2026-12-01', toAccountId: 'cash', category: 'transfer' })],
      '2026-12-05',
    );
    expect(result.bill?.amount).toBe(3000);
    expect(result.cycle?.spent).toBe(2000);
  });

  it('only wants attention within the due-soon window', () => {
    expect(isBillDueSoon(cardCycle(card, spends, '2026-12-01').bill)).toBe(false); // 13 days left
    expect(isBillDueSoon(cardCycle(card, spends, '2026-12-09').bill)).toBe(true); // 5 days left
  });
});

describe('cardReminders', () => {
  const spends = [tx({ amount: 5000, date: '2026-11-20' })];

  it('reminds three days before and on the due day, from today on', () => {
    const cards = [cardCycle(card, spends, '2026-12-05')];
    expect(cardReminders(cards, '2026-12-05')).toEqual([
      { name: 'HDFC card', remaining: 5000, dueDate: '2026-12-14', remindOn: '2026-12-11' },
      { name: 'HDFC card', remaining: 5000, dueDate: '2026-12-14', remindOn: '2026-12-14' },
    ]);
    // Past the early one: only the due-day reminder is left.
    expect(cardReminders([cardCycle(card, spends, '2026-12-12')], '2026-12-12').map((r) => r.remindOn)).toEqual([
      '2026-12-14',
    ]);
  });

  it('wants nothing for a paid, empty or overdue bill', () => {
    const paid = cardCycle(card, [...spends, pay(5000, '2026-12-01')], '2026-12-05');
    const empty = cardCycle(card, [], '2026-12-05');
    const overdue = cardCycle(card, spends, '2026-12-20');
    expect(cardReminders([paid, empty, overdue], '2026-12-05')).toEqual([]);
  });
});
