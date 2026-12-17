import type { Transaction } from '@/features/expenses/types';
import { accrue, instalmentsLeft, nextDueFromDay, summarizeLoan } from '../math';
import type { Loan } from '../types';

const loan: Loan = {
  id: 'l1',
  direction: 'owed',
  type: 'gold',
  party: 'Muthoot',
  title: 'Gold loan',
  principal: 100000,
  interestRate: 0,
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

  it('adds simple daily interest on the reducing balance', () => {
    const gold = { ...loan, interestRate: 12 };
    // 31 days at 12% on 100000 = 1019.18; pay 11500; then 39 days on 89519.18 = 1147.81
    const result = accrue(gold, [payment(11500, '2026-11-05')], '2026-12-14');
    expect(result.interest).toBeCloseTo(2166.99, 1);
    expect(result.balance).toBeCloseTo(90666.99, 1);

    const summary = summarizeLoan(gold, [payment(11500, '2026-11-05')], '2026-12-14');
    expect(summary.remaining).toBeCloseTo(90666.99, 1);
    expect(summary.percentPaid).toBe(11); // 11500 of (11500 + 90666.99)
    expect(summary.emiTooLow).toBe(false);
  });

  it('counts instalments with interest, and flags an EMI that never clears the loan', () => {
    expect(instalmentsLeft(77000, 11500, 0)).toBe(7);
    expect(instalmentsLeft(100000, 11500, 12)).toBe(10); // one more than the 9 it takes interest-free
    expect(instalmentsLeft(100000, 900, 12)).toBeNull(); // 1000 of interest a month beats a 900 EMI

    const stuck = summarizeLoan({ ...loan, interestRate: 12, emi: 900 }, [], '2026-12-14');
    expect(stuck.emiTooLow).toBe(true);
    expect(stuck.projectedEnd).toBeNull();
  });

  it('never reports a negative remaining balance', () => {
    expect(summarizeLoan(loan, [payment(150000, '2026-11-05')], '2026-12-14').remaining).toBe(0);
  });
});
