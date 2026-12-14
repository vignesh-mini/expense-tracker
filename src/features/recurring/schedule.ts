/**
 * The schedule maths, PURE: rules and dates in, dates out. No clock (today is
 * a parameter), no store, no Firebase, so `schedule.test.ts` can pin down
 * every edge case (31 Jan + 1 month, leap years, paused rules, end dates).
 *
 * Dates are "YYYY-MM-DD" strings throughout, like the rest of the app.
 */
import type { Transaction } from '@/features/expenses/types';
import { daysInMonth, toISODate } from '@/utils/format';
import type { RecurringRule } from './types';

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

    for (const dueDate of dueDatesThrough(rule, today)) {
      if (!existing.has(`${rule.id}|${dueDate}`)) plan.creations.push({ rule, dueDate });
    }

    const next = nextDueOnOrAfter(rule, today);
    if (next) {
      const daysUntil = daysBetween(today, next);
      if (daysUntil <= rule.remindDaysBefore && rule.lastReminderDate !== next) {
        plan.reminders.push({ rule, dueDate: next, daysUntil });
      }
    }
  }
  return plan;
}

export function describeDue(daysUntil: number): string {
  if (daysUntil <= 0) return 'due today';
  if (daysUntil === 1) return 'due tomorrow';
  return `due in ${daysUntil} days`;
}
