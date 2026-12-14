/**
 * Recurring rules (lesson 18): "rent, ₹12,000, every month from the 1st".
 * A rule is a TEMPLATE plus a SCHEDULE. The app turns it into real
 * transactions when their dates arrive (materialisation) and reminds you a
 * few days before. The rule never changes the transactions it already made.
 */
import type { ExpenseCategory, TransactionKind } from '@/features/expenses/types';

export const RECURRENCE_FREQUENCIES = ['weekly', 'monthly', 'yearly'] as const;
export type RecurrenceFrequency = (typeof RECURRENCE_FREQUENCIES)[number];

export const FREQUENCY_LABEL: Record<RecurrenceFrequency, string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
};

/** Days before the due date to remind; 0 = on the day. */
export const REMIND_OPTIONS = [0, 1, 2, 3, 7] as const;

export interface RecurringInput {
  /** transfers can recur too (a monthly SIP from bank to a savings account) */
  kind: TransactionKind;
  title: string;
  amount: number;
  category: ExpenseCategory;
  note: string;
  accountId: string | null;
  toAccountId: string | null;
  frequency: RecurrenceFrequency;
  /** first due date, "YYYY-MM-DD"; later dues are computed from it */
  startDate: string;
  /** last possible due date, or null for "until I stop it" */
  endDate: string | null;
  remindDaysBefore: number;
  paused: boolean;
  /** the loan this rule pays (lesson 19); its entries carry the same loanId */
  loanId: string | null;
}

export interface RecurringRule extends RecurringInput {
  id: string;
  /** the latest due date already turned into a transaction; null = none yet */
  lastGeneratedDate: string | null;
  /** the due date the last reminder was sent for, so it is sent once */
  lastReminderDate: string | null;
  createdAt: string;
  updatedAt: string;
}
