/**
 * Loan arithmetic, PURE: a loan, its payments and today in; a summary out.
 * Tested in math.test.ts without a store or Firebase.
 *
 * Deliberately simple: "remaining" is principal minus everything paid. Real
 * amortisation (how much of each EMI is interest) is an exercise; for a
 * household ledger, "how much is left and when will it end" is the question.
 */
import type { Transaction } from '@/features/expenses/types';
import { addMonthsClamped } from '@/features/recurring/schedule';
import { daysInMonth } from '@/utils/format';
import type { Loan } from './types';

export interface LoanSummary {
  loan: Loan;
  paid: number;
  paymentCount: number;
  /** principal - paid, never below 0 */
  remaining: number;
  /** 0-100 */
  percentPaid: number;
  /** next instalment date, or null when closed, settled or without a due day */
  nextDueDate: string | null;
  /** remaining / emi, rounded up; null without an EMI */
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

export function summarizeLoan(loan: Loan, payments: Transaction[], today: string): LoanSummary {
  const paid = payments.reduce((sum, item) => sum + item.amount, 0);
  const remaining = Math.max(loan.principal - paid, 0);
  const settled = loan.closed || remaining === 0;
  const percentPaid = loan.principal > 0 ? Math.min(100, Math.round((paid / loan.principal) * 100)) : 0;
  const nextDueDate = settled || !loan.dueDay ? null : nextDueFromDay(loan.dueDay, today);
  const monthsLeft = !settled && loan.emi && loan.emi > 0 ? Math.ceil(remaining / loan.emi) : null;
  const projectedEnd = monthsLeft !== null ? addMonthsClamped(nextDueDate ?? today, monthsLeft - 1).slice(0, 7) : null;
  return { loan, paid, paymentCount: payments.length, remaining, percentPaid, nextDueDate, monthsLeft, projectedEnd };
}
