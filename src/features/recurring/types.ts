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

/**
 * How a rule turns into transactions (lesson 21 addendum):
 *   auto    the app enters the transaction on every due date (rent, salary, SIP)
 *   manual  remind only: the user enters it by hand on whatever day they pay
 *           (a chit, a hand loan, anything "some time this month")
 */
export const RULE_MODES = ['auto', 'manual'] as const;
export type RuleMode = (typeof RULE_MODES)[number];

/** "this month" and friends, for remind-only rows on Home. */
export const PERIOD_WORD: Record<RecurrenceFrequency, string> = {
  weekly: 'this week',
  monthly: 'this month',
  yearly: 'this year',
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
  mode: RuleMode;
  /** the loan this rule pays (lesson 19); its entries carry the same loanId */
  loanId: string | null;
  /** the savings goal this rule feeds (lesson 21); its entries carry the same goalId */
  goalId: string | null;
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

/**
 * What the transaction form hands over when the user taps "Repeat this":
 * the template half of a rule. The schedule half is chosen on the rule form.
 */
export type RecurringPrefill = Partial<
  Pick<RecurringInput, 'kind' | 'title' | 'amount' | 'category' | 'accountId' | 'toAccountId' | 'note' | 'goalId'>
>;

/** A rule seeded from a transaction: monthly from today, reminder the day before, open-ended. */
export function ruleFromPrefill(prefill: RecurringPrefill, today: string): RecurringInput {
  return {
    kind: prefill.kind ?? 'expense',
    title: prefill.title ?? '',
    amount: prefill.amount ?? 0,
    category: prefill.category ?? (prefill.kind === 'income' ? 'salary' : 'bills'),
    note: prefill.note ?? '',
    accountId: prefill.accountId ?? null,
    toAccountId: prefill.toAccountId ?? null,
    frequency: 'monthly',
    startDate: today,
    endDate: null,
    remindDaysBefore: 1,
    paused: false,
    mode: 'auto',
    loanId: null,
    goalId: prefill.goalId ?? null,
  };
}
