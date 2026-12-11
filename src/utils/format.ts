/**
 * Pure helper functions. "Pure" = same input always gives the same output and
 * nothing outside the function changes. Pure functions are trivial to unit test,
 * which is why we keep formatting/date logic here instead of inside components.
 */

/** 1234.5 -> "INR 1,234.50" style string (uses the device's Intl support; falls back gracefully). */
export function formatCurrency(amount: number, currency = 'INR', locale = 'en-IN'): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

/** Date object -> "YYYY-MM-DD" in LOCAL time (we never want UTC shifting a day). */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function daysAgoISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return toISODate(d);
}

/** Accepts only real calendar dates in YYYY-MM-DD form (rejects 2025-02-30). */
export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00`);
  return !Number.isNaN(parsed.getTime()) && toISODate(parsed) === value;
}

/** "2025-12-10" -> "10 Dec 2025" */
export function formatDate(iso: string, locale = 'en-IN'): string {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "2025-12-10" -> "2025-12"  (handy for grouping/filtering by month) */
export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function currentMonthKey(): string {
  return monthKey(todayISO());
}

/** "2025-12" -> "December 2025" */
export function formatMonth(key: string, locale = 'en-IN'): string {
  const d = new Date(`${key}-01T00:00:00`);
  return d.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
}
