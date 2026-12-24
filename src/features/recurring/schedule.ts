/**
 * The schedule maths, PURE: rules and dates in, dates out. No clock (today is
 * a parameter), no store, no Firebase, so `schedule.test.ts` can pin down
 * every edge case (31 Jan + 1 month, leap years, paused rules, end dates).
 *
 * Dates are "YYYY-MM-DD" strings throughout, like the rest of the app.
 */
import type { Transaction } from '@/features/expenses/types';
import { daysInMonth, toISODate } from '@/utils/format';
import type { RecurrenceFrequency, RecurringRule } from './types';
import { currentStrings } from '@/i18n/locale';

/** Guards the loops below: a rule that somehow never reaches `through` must still terminate. */
const MAX_OCCURRENCES = 1000;

export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00`);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  const a = new Date(`${from}T00:00:00`).getTime();
  const b = new Date(`${to}T00:00:00`).getTime();
  return Math.round((b - a) / 86_400_000);
}

/**
 * The same day-of-month `months` later, clamped to the target month's length.
 * The anchor is the ORIGINAL day, so a rule that starts on the 31st lands on
 * 28 Feb and then back on 31 Mar, instead of drifting to the 28th forever.
 */
export function addMonthsClamped(iso: string, months: number, anchorDay = Number(iso.slice(8))): string {
  const [year, month] = iso.split('-').map(Number);
  const total = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(total / 12);
  const targetMonth = (total % 12) + 1;
  const key = `${targetYear}-${String(targetMonth).padStart(2, '0')}`;
  const day = Math.min(anchorDay, daysInMonth(key));
  return `${key}-${String(day).padStart(2, '0')}`;
}

/** The n-th due date of a rule (n = 0 is the start date). */
export function occurrence(rule: Pick<RecurringRule, 'frequency' | 'startDate'>, n: number): string {
  switch (rule.frequency) {
    case 'weekly':
      return addDays(rule.startDate, 7 * n);
    case 'monthly':
      return addMonthsClamped(rule.startDate, n);
    case 'yearly':
      return addMonthsClamped(rule.startDate, 12 * n);
  }
}

/** The first due date on or after `date`, or null when the rule has ended by then. */
export function nextDueOnOrAfter(rule: RecurringRule, date: string): string | null {
  for (let n = 0; n < MAX_OCCURRENCES; n++) {
    const due = occurrence(rule, n);
    if (rule.endDate && due > rule.endDate) return null;
    if (due >= date) return due;
  }
  return null;
}

/**
 * Every due date up to and including `through` that has not been generated
 * yet. "Generated" is tracked by `lastGeneratedDate`, so a phone that was off
 * for two months catches up with two entries, not zero and not twenty.
 */
export function dueDatesThrough(rule: RecurringRule, through: string): string[] {
  const dates: string[] = [];
  for (let n = 0; n < MAX_OCCURRENCES; n++) {
    const due = occurrence(rule, n);
    if (due > through) break;
    if (rule.endDate && due > rule.endDate) break;
    if (!rule.lastGeneratedDate || due > rule.lastGeneratedDate) dates.push(due);
  }
  return dates;
}

export interface PlannedCreation {
  rule: RecurringRule;
  dueDate: string;
}

export interface PlannedReminder {
  rule: RecurringRule;
  dueDate: string;
  /** 0 = due today */
  daysUntil: number;
}

export interface ProcessPlan {
  creations: PlannedCreation[];
  reminders: PlannedReminder[];
}

/**
 * What to do today: which transactions to create and which reminders to send.
 * Pure, so the hook can call it on every render cheaply and the thunk only
 * runs when the plan is non-empty.
 *
 * A creation is skipped when a transaction from this rule on that date
 * already exists (the write landed but the rule update did not); the rule's
 * bookkeeping still advances, so the gap heals itself on the next run.
 */
export function planProcessing(rules: RecurringRule[], transactions: Transaction[], today: string): ProcessPlan {
  const existing = new Set(
    transactions.filter((item) => item.recurringId).map((item) => `${item.recurringId}|${item.date}`),
  );
  const plan: ProcessPlan = { creations: [], reminders: [] };

  for (const rule of rules) {
    if (rule.paused) continue;

    // Remind-only rules never create anything; the user enters the transaction by hand.
    if (rule.mode !== 'manual') {
      for (const dueDate of dueDatesThrough(rule, today)) {
        if (!existing.has(`${rule.id}|${dueDate}`)) plan.creations.push({ rule, dueDate });
      }
    }

    const next = nextDueOnOrAfter(rule, today);
    if (next) {
      const daysUntil = daysBetween(today, next);
      // No reminder for a remind-only rule whose entry for this period already exists.
      const entered = rule.mode === 'manual' && isEnteredForPeriod(rule, transactions, next);
      if (!entered && daysUntil <= rule.remindDaysBefore && rule.lastReminderDate !== next) {
        plan.reminders.push({ rule, dueDate: next, daysUntil });
      }
    }
  }
  return plan;
}

export function describeDue(daysUntil: number): string {
  // Lesson 35: worded in the current language, like the date helpers (i18n/locale.ts).
  const t = currentStrings().recurring;
  if (daysUntil <= 0) return t.dueToday;
  if (daysUntil === 1) return t.dueTomorrow;
  return t.dueIn(daysUntil);
}

/* ----- Remind-only rules (lesson 21 addendum) ----- */

/**
 * "Paid some time this month": the PERIOD of a due date is its calendar month
 * (monthly), its calendar year (yearly), or three days either side (weekly).
 * A transaction from the rule inside that period counts as this period's entry.
 */
export function isSamePeriod(frequency: RecurrenceFrequency, dueDate: string, date: string): boolean {
  switch (frequency) {
    case 'monthly':
      return dueDate.slice(0, 7) === date.slice(0, 7);
    case 'yearly':
      return dueDate.slice(0, 4) === date.slice(0, 4);
    case 'weekly':
      return Math.abs(daysBetween(dueDate, date)) <= 3;
  }
}

/** The latest due date on or before `date`, or null when the rule starts later. */
export function lastDueOnOrBefore(rule: RecurringRule, date: string): string | null {
  let last: string | null = null;
  for (let n = 0; n < MAX_OCCURRENCES; n++) {
    const due = occurrence(rule, n);
    if (due > date) break;
    if (rule.endDate && due > rule.endDate) break;
    last = due;
  }
  return last;
}

/**
 * The due date a remind-only rule is "about" today: this period's, even if its
 * day has passed (the payment may still be pending), otherwise the next one.
 * An automatic rule only ever looks forward; a manual one keeps the current
 * period open until an entry appears.
 */
export function currentDue(rule: RecurringRule, today: string): string | null {
  const last = lastDueOnOrBefore(rule, today);
  if (last && isSamePeriod(rule.frequency, last, today)) return last;
  return nextDueOnOrAfter(rule, today);
}

/** True when a transaction tagged with this rule exists in the due date's period. */
export function isEnteredForPeriod(
  rule: RecurringRule,
  transactions: readonly Transaction[],
  dueDate: string,
): boolean {
  return transactions.some((item) => item.recurringId === rule.id && isSamePeriod(rule.frequency, dueDate, item.date));
}

/**
 * Lesson 25: with a shared ledger two phones may process the same rule at the
 * same moment. A deterministic document id turns that race into two writes
 * of the same document instead of two documents.
 */
export function generatedExpenseId(ruleId: string, dueDate: string): string {
  return `${ruleId}_${dueDate}`;
}
