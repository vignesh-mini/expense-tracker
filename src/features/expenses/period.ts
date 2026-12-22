/**
 * The list screen's PERIOD maths, pure: a day, a week or a month as an
 * inclusive range of ISO dates, how to step it, and how to cut a month into
 * weeks. No React, no Redux, no clock (today is always passed in), so every
 * rule has a test in __tests__/period.test.ts.
 *
 * Why ranges and not the `startsWith('2025-12')` trick the month selectors
 * use: a week can straddle two months (29 Dec – 4 Jan), and no prefix covers
 * that. ISO dates still compare correctly as plain strings, so "in range" is
 * just `start <= date && date <= end`.
 *
 * Weeks start on MONDAY (ISO 8601, and how Indian calendars and payrolls
 * count a week).
 */
import type { Transaction } from './types';

export type PeriodMode = 'day' | 'week' | 'month';

export interface Period {
  mode: PeriodMode;
  /** first day, inclusive: "2026-12-14" */
  start: string;
  /** last day, inclusive: "2026-12-20" */
  end: string;
}

// ---- date arithmetic on "YYYY-MM-DD" strings, in UTC so no timezone or DST can shift a day ----

function toUTC(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUTC(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const date = toUTC(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return fromUTC(date);
}

/** The Monday on or before `iso`. getUTCDay(): Sunday 0 … Saturday 6, so Sunday steps back 6. */
export function weekStart(iso: string): string {
  const day = toUTC(iso).getUTCDay();
  return addDays(iso, -((day + 6) % 7));
}

function monthEnd(iso: string): string {
  const date = toUTC(`${iso.slice(0, 7)}-01`);
  date.setUTCMonth(date.getUTCMonth() + 1, 0); // day 0 of next month = last day of this one
  return fromUTC(date);
}

// ---- periods ----

/** The day, week or month that contains `iso`. */
export function periodContaining(mode: PeriodMode, iso: string): Period {
  if (mode === 'day') return { mode, start: iso, end: iso };
  if (mode === 'week') {
    const start = weekStart(iso);
    return { mode, start, end: addDays(start, 6) };
  }
  return { mode, start: `${iso.slice(0, 7)}-01`, end: monthEnd(iso) };
}

/** One step back (-1) or forward (+1): the previous/next day, week or month. */
export function shiftPeriod(period: Period, delta: number): Period {
  if (period.mode === 'day') return periodContaining('day', addDays(period.start, delta));
  if (period.mode === 'week') return periodContaining('week', addDays(period.start, delta * 7));
  // Months differ in length, so step from the 1st, where every month has a day.
  const first = toUTC(period.start);
  first.setUTCMonth(first.getUTCMonth() + delta, 1);
  return periodContaining('month', fromUTC(first));
}

export function inPeriod(iso: string, period: Period): boolean {
  return period.start <= iso && iso <= period.end;
}

export function isCurrentPeriod(period: Period, today: string): boolean {
  return inPeriod(today, period);
}

/**
 * Switching Day/Week/Month keeps you where you were looking: the new period
 * contains the old one's last day, or today if the old one runs past it. So
 * "November" -> Week opens the last week of November, and "this month" ->
 * Week opens this week, not the month's final (future) week.
 */
export function switchMode(period: Period, mode: PeriodMode, today: string): Period {
  const anchor = period.end > today ? today : period.end;
  return periodContaining(mode, anchor);
}

/**
 * A short range label: "14 – 20 Dec", "29 Dec – 4 Jan". `monthNames` is passed
 * in (short month names) so the function stays locale-free and testable.
 */
export function rangeLabel(start: string, end: string, monthNames: readonly string[]): string {
  const day = (iso: string) => String(Number(iso.slice(8, 10)));
  const month = (iso: string) => monthNames[Number(iso.slice(5, 7)) - 1];
  if (start === end) return `${day(start)} ${month(start)}`;
  if (start.slice(0, 7) === end.slice(0, 7)) return `${day(start)} – ${day(end)} ${month(end)}`;
  return `${day(start)} ${month(start)} – ${day(end)} ${month(end)}`;
}

// ---- a month cut into weeks (the Month view's default grouping) ----

export interface WeekGroup {
  /** the week's Monday, unique per group */
  key: string;
  /** the part of the week inside the period: the 1st of a month may be a Thursday */
  start: string;
  end: string;
  data: Transaction[];
}

/**
 * Groups newest-first transactions into Monday-to-Sunday weeks, clipped to
 * `within` so the first week of December reads "1 – 6 Dec", not "30 Nov – 6
 * Dec". Rows keep their order (newest first), so weeks come out newest first.
 */
export function groupByWeek(items: readonly Transaction[], within: Period): WeekGroup[] {
  const groups: WeekGroup[] = [];
  for (const item of items) {
    const monday = weekStart(item.date);
    let group = groups[groups.length - 1];
    if (!group || group.key !== monday) {
      const sunday = addDays(monday, 6);
      group = {
        key: monday,
        start: monday < within.start ? within.start : monday,
        end: sunday > within.end ? within.end : sunday,
        data: [],
      };
      groups.push(group);
    }
    group.data.push(item);
  }
  return groups;
}

/**
 * The SAME stretch of last month: on 22 Dec, 1–22 Nov. Comparing this month
 * so far with all of last month would always say "spending is down" until the
 * month ends; comparing like with like is the honest version. A day past the
 * end of a short month is clipped (31 Mar compares with 1–28 Feb).
 */
export function sameSpanLastMonth(today: string): Period {
  const lastMonth = shiftPeriod(periodContaining('month', today), -1);
  const day = today.slice(8, 10);
  const end = `${lastMonth.start.slice(0, 8)}${day}`;
  return { mode: 'month', start: lastMonth.start, end: end > lastMonth.end ? lastMonth.end : end };
}
