/**
 * The bridge between loans and recurring rules: an EMI is just a monthly
 * recurring transaction tagged with the loan. One pure function builds the
 * rule from the loan's terms so the loan form and the rule form agree.
 */
import { addMonthsClamped } from '@/features/recurring/schedule';
import type { RecurringInput } from '@/features/recurring/types';
import { nextDueFromDay } from './math';
import type { Loan } from './types';

export function emiRuleFor(loan: Loan, today: string): RecurringInput {
  const owed = loan.direction === 'owed';
  const startDate = loan.dueDay ? nextDueFromDay(loan.dueDay, today) : today;
  return {
    kind: owed ? 'expense' : 'income',
    title: `${owed ? 'EMI' : 'Repayment'}: ${loan.title}`,
    amount: loan.emi ?? 0,
    category: owed ? 'loan' : 'loan_repaid',
    note: loan.party ? `To ${loan.party}` : '',
    accountId: loan.accountId,
    toAccountId: null,
    frequency: 'monthly',
    startDate,
    // tenure counts instalments, and the first one is the start date itself
    endDate: loan.tenureMonths ? addMonthsClamped(startDate, loan.tenureMonths - 1) : null,
    remindDaysBefore: 2,
    paused: false,
    mode: 'auto',
    loanId: loan.id,
    goalId: null,
  };
}
