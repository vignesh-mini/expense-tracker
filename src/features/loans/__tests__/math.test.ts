import type { Transaction } from '@/features/expenses/types';
import { nextDueFromDay, summarizeLoan } from '../math';
import type { Loan } from '../types';

const loan: Loan = {
  id: 'l1',
  direction: 'owed',
  type: 'gold',
  party: 'Muthoot',
  title: 'Gold loan',
  principal: 100000,
  interestRate: 12,
  emi: 11500,
  dueDay: 5,
  startDate: '2026-10-05',
  tenureMonths: 9,
  accountId: null,
  note: '',
  closed: false,
  createdAt: '',
  updatedAt: '',
};

function payment(amount: number, date: string): Transaction {
  return {
    id: `p-${date}`,
    kind: 'expense',
    title: 'EMI',
    amount,
    category: 'loan',
    date,
    note: '',
    accountId: null,
    toAccountId: null,
    recurringId: null,
    loanId: 'l1',
    goalId: null,
    createdAt: '',
    updatedAt: '',
  };
}

describe('nextDueFromDay', () => {
  it('uses this month while the day is still ahead, otherwise next month', () => {
    expect(nextDueFromDay(20, '2026-12-14')).toBe('2026-12-20');
    expect(nextDueFromDay(5, '2026-12-14')).toBe('2027-01-05');
    expect(nextDueFromDay(14, '2026-12-14')).toBe('2026-12-14'); // due today counts as upcoming
  });

  it('clamps to short months', () => {
    expect(nextDueFromDay(28, '2027-02-10')).toBe('2027-02-28');
  });
});

describe('summarizeLoan', () => {
  it('derives paid, remaining and the finish line from payments', () => {
    const summary = summarizeLoan(loan, [payment(11500, '2026-11-05'), payment(11500, '2026-12-05')], '2026-12-14');
    expect(summary.paid).toBe(23000);
    expect(summary.remaining).toBe(77000);
    expect(summary.percentPaid).toBe(23);
    expect(summary.nextDueDate).toBe('2027-01-05');
    expect(summary.monthsLeft).toBe(7); // ceil(77000 / 11500)
    expect(summary.projectedEnd).toBe('2027-07'); // Jan + 6 more
  });

  it('treats a fully paid or closed loan as settled', () => {
    const paidOff = summarizeLoan(loan, [payment(100000, '2026-11-05')], '2026-12-14');
    expect(paidOff.remaining).toBe(0);
    expect(paidOff.nextDueDate).toBeNull();
    expect(paidOff.monthsLeft).toBeNull();

    const closed = summarizeLoan({ ...loan, closed: true }, [], '2026-12-14');
    expect(closed.nextDueDate).toBeNull();
  });

  it('never reports a negative remaining balance', () => {
    expect(summarizeLoan(loan, [payment(150000, '2026-11-05')], '2026-12-14').remaining).toBe(0);
  });
});
