/**
 * Loan arithmetic, PURE: a loan, its payments and today in; a summary out.
 * Tested in math.test.ts without a store or Firebase.
 *
 * Lesson 29: interest counts. The balance is a REDUCING balance with simple daily interest:
 * between two dates the outstanding amount grows by balance x rate x days / 365, and each payment
 * then brings it down. That is how gold, personal and vehicle loans are usually charged. It is an
 * ESTIMATE (lenders differ on day counts, fees and compounding), so the screen says so. With a
 * rate of 0 it collapses to the old rule: remaining = principal - paid.
 */
import type { Transaction } from '@/features/expenses/types';
import { addMonthsClamped, daysBetween } from '@/features/recurring/schedule';
import { daysInMonth } from '@/utils/format';
import { round2 } from '@/utils/money';
import type { Loan } from './types';

export interface LoanSummary {
  loan: Loan;
  paid: number;
  paymentCount: number;
  /** what is still owed today: principal + interest so far - paid, never below 0 */
  remaining: number;
  /** interest charged from the start date until today (0 for an interest-free loan) */
  interest: number;
  /** true when the EMI does not even cover a month's interest, so the loan never ends at this rate */
  emiTooLow: boolean;
  /** 0-100 */
  percentPaid: number;
  /** next instalment date, or null when closed, settled or without a due day */
  nextDueDate: string | null;
  /** instalments still to pay at this EMI and rate, rounded up; null without an EMI or when it is too low */
  monthsLeft: number | null;
  /** the month the last instalment lands in, or null */
  projectedEnd: string | null;
}

/** The first date on or after `today` whose day-of-month is `dueDay` (clamped to short months). */
export function nextDueFromDay(dueDay: number, today: string): string {
  const month = today.slice(0, 7);
  const thisMonth = `${month}-${String(Math.min(dueDay, daysInMonth(month))).padStart(2, '0')}`;
  if (thisMonth >= today) return thisMonth;
  const next = addMonthsClamped(`${month}-01`, 1).slice(0, 7);
  return `${next}-${String(Math.min(dueDay, daysInMonth(next))).padStart(2, '0')}`;
}

/**
 * Walks the loan from its start date to `today`: add the interest for each gap, subtract each
 * payment. Once the balance reaches zero nothing more accrues.
 */
export function accrue(loan: Loan, payments: Transaction[], today: string): { balance: number; interest: number } {
  const dailyRate = loan.interestRate / 100 / 365;
  let balance = loan.principal;
  let interest = 0;
  let from = loan.startDate;

  const advanceTo = (date: string) => {
    if (date <= from) return; // a payment dated before the start, or two on one day
    if (dailyRate > 0 && balance > 0) {
      const added = balance * dailyRate * daysBetween(from, date);
      interest += added;
      balance += added;
    }
    from = date;
  };

  // ISO dates sort as strings; copy first because the selector's array must not be mutated.
  for (const payment of [...payments].sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0))) {
    advanceTo(payment.date);
    balance -= payment.amount;
  }
  advanceTo(today);
  return { balance: round2(Math.max(balance, 0)), interest: round2(interest) };
}

/**
 * How many instalments clear `balance` at a monthly rate. Without interest it is a division; with
 * interest it is the standard loan formula n = -ln(1 - r x B / EMI) / ln(1 + r). Returns null when
 * the EMI is not bigger than one month's interest: the balance would never go down.
 */
export function instalmentsLeft(balance: number, emi: number, annualRate: number): number | null {
  const monthlyRate = annualRate / 100 / 12;
  if (monthlyRate === 0) return Math.ceil(balance / emi);
  if (emi <= balance * monthlyRate) return null;
  return Math.ceil(-Math.log(1 - (monthlyRate * balance) / emi) / Math.log(1 + monthlyRate));
}

export function summarizeLoan(loan: Loan, payments: Transaction[], today: string): LoanSummary {
  const paid = round2(payments.reduce((sum, item) => sum + item.amount, 0));
  const { balance: remaining, interest } = accrue(loan, payments, today);
  // `remaining` comes out of accrue() rounded to paise (audit M4), so this equality is safe.
  const settled = loan.closed || remaining === 0;
  // Share of everything due so far (what was paid + what is left), so interest does not inflate it.
  const percentPaid = paid + remaining > 0 ? Math.min(100, Math.round((paid / (paid + remaining)) * 100)) : 0;
  const nextDueDate = settled || !loan.dueDay ? null : nextDueFromDay(loan.dueDay, today);
  const hasEmi = !settled && loan.emi !== null && loan.emi > 0;
  const monthsLeft = hasEmi ? instalmentsLeft(remaining, loan.emi as number, loan.interestRate) : null;
  const emiTooLow = hasEmi && monthsLeft === null;
  const projectedEnd = monthsLeft !== null ? addMonthsClamped(nextDueDate ?? today, monthsLeft - 1).slice(0, 7) : null;
  return {
    loan,
    paid,
    paymentCount: payments.length,
    remaining,
    interest,
    emiTooLow,
    percentPaid,
    nextDueDate,
    monthsLeft,
    projectedEnd,
  };
}
