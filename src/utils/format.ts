/**
 * Pure helper functions. "Pure" = same input always gives the same output and
 * nothing outside the function changes. Pure functions are trivial to unit test,
 * which is why we keep formatting/date logic here instead of inside components.
 *
 * Lesson 35: DATES follow the app language. Their `locale` defaults to
 * `dateLocale()` ("en-IN" or "ta-IN") and "Today"/"Yesterday" come from the
 * current dictionary, both read from i18n/locale.ts, which the language switch
 * updates before anything re-renders. Money stays en-IN in every language.
 */
import { currentStrings, dateLocale } from '@/i18n/locale';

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

/**
 * Indian short form for tight rows: 115505 -> "₹1.16L", 2500000 -> "₹25L",
 * 8000 -> "₹8,000" (whole rupees). Used where a full "₹23,84,495.00" would
 * truncate, such as the goal progress line.
 */
export function formatCurrencyShort(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  // "1.50" -> "1.5", "25.00" -> "25"; the dot is removed only together with trailing zeros.
  const trim = (n: number) => n.toFixed(2).replace(/\.?0+$/, '');
  if (abs >= 1_00_00_000) return `${sign}₹${trim(abs / 1_00_00_000)}Cr`;
  if (abs >= 1_00_000) return `${sign}₹${trim(abs / 1_00_000)}L`;
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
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
export function formatDate(iso: string, locale = dateLocale()): string {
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
export function formatMonth(key: string, locale = dateLocale()): string {
  const d = new Date(`${key}-01T00:00:00`);
  return d.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
}

/** "2025-12" + 1 -> "2026-01";  "2025-01" - 1 -> "2024-12" */
export function shiftMonth(key: string, delta: number): string {
  const [year, month] = key.split('-').map(Number);
  // JS months are 0-based, and an out-of-range month rolls the year over for us.
  const d = new Date(year, month - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** "2025-12-10" -> "2025" */
export function yearKey(iso: string): string {
  return iso.slice(0, 4);
}

export function currentYearKey(): string {
  return yearKey(todayISO());
}

/** "2025" -> ["2025-01", "2025-02", ..., "2025-12"] */
export function monthsOfYear(year: string): string[] {
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
}

/** "2025-02" -> 28. Trick: day 0 of the NEXT month is the last day of this one. */
export function daysInMonth(key: string): number {
  const [year, month] = key.split('-').map(Number);
  return new Date(year, month, 0).getDate();
}

/** "2025-12" -> ["2025-12-01", ..., "2025-12-31"]; charts need every day, even empty ones. */
export function datesOfMonth(key: string): string[] {
  return Array.from({ length: daysInMonth(key) }, (_, i) => `${key}-${String(i + 1).padStart(2, '0')}`);
}

/** "2025-12" -> "Dec" */
export function formatMonthShort(key: string, locale = dateLocale()): string {
  return new Date(`${key}-01T00:00:00`).toLocaleDateString(locale, { month: 'short' });
}

/** "2025-12-10" -> "Today" | "Yesterday" | "Wed, 10 Dec"  (section headings in the list) */
export function formatDayHeading(iso: string, locale = dateLocale()): string {
  if (iso === todayISO()) return currentStrings().common.today;
  if (iso === daysAgoISO(1)) return currentStrings().common.yesterday;
  return new Date(`${iso}T00:00:00`).toLocaleDateString(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

/** 1234 -> "1.2k", 950 -> "950", 2500000 -> "2.5M". For chart axes where space is tight. */
export function formatCompact(amount: number): string {
  const trim = (n: number) => n.toFixed(1).replace(/\.0$/, '');
  if (amount >= 1_000_000) return `${trim(amount / 1_000_000)}M`;
  if (amount >= 1_000) return `${trim(amount / 1_000)}k`;
  return String(Math.round(amount));
}

/**
 * Keep only what a money amount can contain: digits and ONE decimal point with
 * at most two decimals. `keyboardType="decimal-pad"` is a hint, not a guarantee:
 * hardware keyboards, emulators and some soft keyboards ignore it, so the
 * screen must defend itself.
 */
export function sanitizeAmountInput(text: string): string {
  const cleaned = text.replace(/[^0-9.]/g, '');
  const [whole = '', ...decimals] = cleaned.split('.');
  if (decimals.length === 0) return whole;
  return `${whole}.${decimals.join('').slice(0, 2)}`;
}

/** "2025-12-10" -> "Wed, 10 Dec 2025" (what the date picker field shows) */
export function formatDateLong(iso: string, locale = dateLocale()): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const FALLBACK_SYMBOLS: Record<string, string> = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };

/** "INR" -> "₹". Asks Intl first so any currency works; falls back to a small table. */
export function currencySymbol(currency = 'INR', locale = 'en-IN'): string {
  try {
    const part = new Intl.NumberFormat(locale, { style: 'currency', currency })
      .formatToParts(0)
      .find((p) => p.type === 'currency');
    if (part?.value) return part.value;
  } catch {
    // older JS engines lack formatToParts; use the table below
  }
  return FALLBACK_SYMBOLS[currency] ?? currency;
}

/** "2025-12-11T09:30:00Z" -> "just now" | "5 min ago" | "3 h ago" | "Yesterday" | "10 Dec 2025" */
export function formatRelativeTime(iso: string, now = new Date()): string {
  const then = new Date(iso);
  const seconds = Math.round((now.getTime() - then.getTime()) / 1000);
  if (!Number.isFinite(seconds) || seconds < 45) return 'just now';
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} h ago`;
  if (toISODate(then) === daysAgoISO(1)) return currentStrings().common.yesterday;
  return formatDate(toISODate(then));
}

/**
 * "2026-12-14" -> "14 Dec"; "2025-12-14" -> "14 Dec 2025". The year appears only
 * when it is not the current one (spec 10.3), so list captions stay short.
 */
export function formatDateShort(iso: string, today = todayISO(), locale = dateLocale()): string {
  const sameYear = iso.slice(0, 4) === today.slice(0, 4);
  return new Date(`${iso}T00:00:00`).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

/** U+2212, the true minus sign: the same width as "+", unlike a hyphen. */
export const MINUS = '\u2212';

/**
 * An amount with its direction (spec 10.3): 140 out -> "−₹140.00", 500 in ->
 * "+₹500.00", a transfer -> "₹500.00". Expenses use a TRUE minus sign, so a
 * column of amounts lines up and a screen reader says "minus".
 */
export function formatSignedCurrency(amount: number, direction: 'out' | 'in' | 'none'): string {
  const value = formatCurrency(Math.abs(amount));
  if (direction === 'out') return `${MINUS}${value}`;
  if (direction === 'in') return `+${value}`;
  return value;
}

/**
 * "vignesh murugan" -> "Vignesh Murugan". For DISPLAY only: the name is stored
 * exactly as the user typed it; we just never show a lowercase name on screen.
 * Only the first letter of each word changes, so "McKenzie" stays as typed.
 */
export function capitalizeWords(text: string): string {
  return text.replace(/(^|\s)(\S)/g, (_match, space: string, letter: string) => space + letter.toUpperCase());
}

/**
 * Indian grouping for an amount WHILE IT IS BEING TYPED (release audit, the
 * first-time-user list): "1234567.89" -> "12,34,567.89", "12." -> "12.",
 * "" -> "". The form keeps the raw digits in state (what `sanitizeAmountInput`
 * produces) and shows this in the hero, so the big number reads like every
 * other amount in the app without the input ever holding a comma. Unlike
 * `formatCurrency`, it never rounds, pads or drops a trailing dot: the user
 * is mid-keystroke and the display must mirror exactly what they have typed.
 * Leading zeros are dropped for display only ("007" -> "7"); the raw string
 * is untouched and `Number("007")` is still 7.
 */
export function formatAmountDraft(raw: string): string {
  if (!raw) return '';
  const dot = raw.indexOf('.');
  const whole = (dot === -1 ? raw : raw.slice(0, dot)).replace(/^0+(?=\d)/, '');
  const rest = dot === -1 ? '' : raw.slice(dot); // ".", ".5" or ".89", kept verbatim
  // en-IN groups the last three digits, then every two: 12,34,567.
  const head = whole.slice(0, -3);
  const tail = whole.slice(-3);
  const grouped = head ? `${head.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${tail}` : tail;
  return `${grouped}${rest}`;
}
