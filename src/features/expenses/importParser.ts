/**
 * Parses the "notes app" format many people already keep:
 *
 *   Month of December            optional; the year too: "Month of December 2026"
 *   Dec --> 5                    a day header: month name + day number
 *   Gold loan -- 11500           an item: title -- amount
 *   Fruits -- 150 + 190          amounts may be sums
 *   Hospital -- fee -- 250       extra "--" segments become part of the title
 *   Total -- 12091               ignored, but checked against the items above it
 *
 * It is a PURE function: text in, items + warnings out. No Redux, no Firebase,
 * and the clock is injectable. That makes it trivial to unit test and
 * impossible for it to break anything by being called.
 *
 * Design rule: be tolerant and REPORT, never throw. A note with one odd line
 * should import the other forty and tell the user about the one.
 */
import { isValidISODate, todayISO } from '@/utils/format';
import { guessCategory, type CategoryHint } from './categorize';
import type { Transaction, TransactionInput } from './types';

export interface ParseOptions {
  /** user-defined categories the classifier should recognise by name */
  customCategories?: CategoryHint[];
  /** "YYYY-MM-DD"; defaults to the real today. Injectable for tests. */
  today?: string;
}

export interface ParseResult {
  items: TransactionInput[];
  warnings: string[];
  /** "YYYY-MM" of the last day header seen, for the summary line */
  month: string | null;
  total: number;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH_LINE = /^month\s+of\s+([a-z]+)(?:\s+(\d{4}))?$/i;
const DAY_LINE = /^([a-z]+)\s*-+>\s*(\d{1,2})$/i;
/** "120", "150 + 190", "12.5+7" */
const AMOUNT_EXPR = /^\d+(?:\.\d+)?(?:\s*\+\s*\d+(?:\.\d+)?)*$/;

/** "December" | "Dec" | "dec" -> 11; unknown -> -1 */
function monthIndex(name: string): number {
  return MONTHS.indexOf(name.slice(0, 3).toLowerCase());
}

/** Notes describe the past: "Dec" written in January means LAST December. */
function resolveYear(monthIdx: number, explicitYear: number | undefined, today: string): number {
  if (explicitYear) return explicitYear;
  const currentYear = Number(today.slice(0, 4));
  const currentMonthIdx = Number(today.slice(5, 7)) - 1;
  return monthIdx > currentMonthIdx ? currentYear - 1 : currentYear;
}

export function parseExpenseNotes(text: string, options: ParseOptions = {}): ParseResult {
  const today = options.today ?? todayISO();
  const items: TransactionInput[] = [];
  const warnings: string[] = [];

  let explicitYear: number | undefined;
  let currentDate: string | null = null;
  let dayTotal = 0;
  let month: string | null = null;

  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    const lineNo = index + 1;
    if (!line) return;

    const monthMatch = MONTH_LINE.exec(line);
    if (monthMatch) {
      // Only the year is useful here; every day header carries its own month.
      if (monthMatch[2]) explicitYear = Number(monthMatch[2]);
      return;
    }

    const dayMatch = DAY_LINE.exec(line);
    if (dayMatch) {
      const idx = monthIndex(dayMatch[1] ?? '');
      if (idx === -1) {
        warnings.push(`Line ${lineNo}: unknown month in "${line}"`);
        currentDate = null;
        return;
      }
      const year = resolveYear(idx, explicitYear, today);
      const date = `${year}-${String(idx + 1).padStart(2, '0')}-${String(dayMatch[2]).padStart(2, '0')}`;
      if (!isValidISODate(date)) {
        warnings.push(`Line ${lineNo}: "${line}" is not a real date`);
        currentDate = null;
        return;
      }
      currentDate = date;
      dayTotal = 0;
      month = date.slice(0, 7);
      return;
    }

    const segments = line
      .split('--')
      .map((segment) => segment.trim())
      .filter(Boolean);
    if (segments.length < 2) {
      warnings.push(`Line ${lineNo}: could not read "${line}" (expected "title -- amount")`);
      return;
    }

    const amountText = segments[segments.length - 1] ?? '';
    const titleParts = segments.slice(0, -1);
    if (!AMOUNT_EXPR.test(amountText)) {
      warnings.push(`Line ${lineNo}: "${amountText}" is not an amount`);
      return;
    }
    const amount = amountText.split('+').reduce((sum, part) => sum + Number(part), 0);

    if ((titleParts[0] ?? '').toLowerCase() === 'total') {
      // The note's own arithmetic, used as a free consistency check.
      if (currentDate && Math.abs(amount - dayTotal) > 0.009) {
        warnings.push(`${currentDate}: items add up to ${dayTotal} but the note says Total ${amount}`);
      }
      return;
    }

    if (!currentDate) {
      warnings.push(`Line ${lineNo}: "${line}" comes before any day header like "Dec --> 1"`);
      return;
    }

    const title = titleParts.join(' - ');
    items.push({
      kind: 'expense', // notes are spending; income and accounts are entered in the app
      accountId: null,
      toAccountId: null,
      recurringId: null,
      loanId: null,
      goalId: null,
      title,
      amount: Math.round(amount * 100) / 100,
      category: guessCategory(title, options.customCategories),
      date: currentDate,
      // keep the breakdown ("150 + 190") where the user can still see it
      note: amountText.includes('+') ? amountText.replace(/\s+/g, ' ') : '',
    });
    dayTotal += amount;
  });

  return { items, warnings, month, total: items.reduce((sum, item) => sum + item.amount, 0) };
}

// ---------------------------------------------------------------------------
// Re-import safety. Pasting the same notes twice must not double every
// expense, so each parsed item is matched against what is already stored:
// same day + same title (case-insensitive) means "replace", otherwise "add".
// The n-th "Snacks" on a day pairs with the n-th stored "Snacks" on that day.
// ---------------------------------------------------------------------------

export interface ImportPlan {
  adds: TransactionInput[];
  updates: { id: string; changes: TransactionInput }[];
  /** one entry per input item, in order, so a preview can tag each row */
  kinds: ('add' | 'replace')[];
}

export function planImport(items: TransactionInput[], existing: Transaction[]): ImportPlan {
  const keyOf = (date: string, title: string) => `${date}|${title.trim().toLowerCase()}`;

  const pool = new Map<string, Transaction[]>();
  for (const expense of existing) {
    // The importer only produces expenses, so an income or transfer with the same title is never a match.
    if (expense.kind !== 'expense') continue;
    const key = keyOf(expense.date, expense.title);
    // Push into the existing bucket (audit L4): re-spreading the array per item made this quadratic.
    const bucket = pool.get(key);
    if (bucket) bucket.push(expense);
    else pool.set(key, [expense]);
  }

  const plan: ImportPlan = { adds: [], updates: [], kinds: [] };
  for (const item of items) {
    const match = pool.get(keyOf(item.date, item.title))?.shift(); // consume so it is matched once
    if (match) {
      // Keep the links the stored entry already has: an EMI payment must stay tied to its loan.
      plan.updates.push({
        id: match.id,
        changes: { ...item, recurringId: match.recurringId, loanId: match.loanId, goalId: match.goalId },
      });
      plan.kinds.push('replace');
    } else {
      plan.adds.push(item);
      plan.kinds.push('add');
    }
  }
  return plan;
}
