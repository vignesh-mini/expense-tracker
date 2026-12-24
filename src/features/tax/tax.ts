/**
 * Tax-saving tracker (lesson 48), PURE: tested in __tests__/tax.test.ts.
 *
 * Under India's OLD tax regime, money put into certain things lowers taxable
 * income, each section up to a limit per FINANCIAL YEAR (1 April – 31 March):
 *
 *   80C        ₹1,50,000  PPF, ELSS, LIC premium, EPF, NSC, tax-saver FD,
 *                         Sukanya Samriddhi, home-loan principal, children's tuition
 *   80D        ₹25,000    health insurance for you and your family
 *                         (more for senior citizens and for parents: the screen says so)
 *   80CCD(1B)  ₹50,000    NPS, on top of 80C
 *
 * An entry counts when it carries `taxSection` (an OPTIONAL Transaction field,
 * picked on the form). Nothing is computed about tax itself, only how far
 * each section is filled, because what it saves depends on the slab, the
 * regime and other income the app does not know. The NEW regime (the default
 * since FY 2023-24) allows none of these; the screen says that too.
 */
import type { Transaction } from '@/features/expenses/types';
import { daysBetween } from '@/features/recurring/schedule';
import { round2, sumMoney } from '@/utils/money';

export const TAX_SECTIONS = ['80C', '80D', '80CCD1B'] as const;
export type TaxSection = (typeof TAX_SECTIONS)[number];

export const TAX_LIMITS: Record<TaxSection, number> = {
  '80C': 150000,
  '80D': 25000,
  '80CCD1B': 50000,
};

/** Categories whose entries are often tax-saving: the form offers the tag for these (and any titled like one). */
export const TAX_CATEGORIES: ReadonlySet<string> = new Set([
  'savings',
  'investment',
  'health',
  'loan',
  'bills',
  'other',
]);

/** Words in an entry's name that usually mean a section, checked in this order (NPS before the 80C list). */
const KEYWORDS: [TaxSection, RegExp][] = [
  ['80CCD1B', /\bnps\b|national pension/i],
  ['80D', /health insurance|mediclaim|medi ?claim|star health|care health|niva bupa|health policy/i],
  [
    '80C',
    /\bppf\b|\belss\b|\blic\b|life insurance|\bepf\b|\bvpf\b|\bnsc\b|sukanya|\bssy\b|tax ?saver|tuition|school fee/i,
  ],
];

/** The section an entry's name suggests, or null. */
export function suggestTaxSection(title: string): TaxSection | null {
  return KEYWORDS.find(([, pattern]) => pattern.test(title))?.[0] ?? null;
}

export interface FinancialYear {
  /** "2026-27" */
  label: string;
  start: string;
  end: string;
}

/** The financial year a date falls in: April to March. */
export function financialYear(date: string): FinancialYear {
  const year = Number(date.slice(0, 4));
  const startYear = Number(date.slice(5, 7)) >= 4 ? year : year - 1;
  return {
    label: `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`,
    start: `${startYear}-04-01`,
    end: `${startYear + 1}-03-31`,
  };
}

/** The year before or after: `shiftYear(fy, -1)`. */
export function shiftFinancialYear(fy: FinancialYear, delta: number): FinancialYear {
  return financialYear(`${Number(fy.start.slice(0, 4)) + delta}-04-01`);
}

export interface SectionSummary {
  section: TaxSection;
  limit: number;
  total: number;
  /** what still lowers tax this year: limit − total, never below zero */
  room: number;
  /** total / limit as a whole percentage, capped at 100 */
  percent: number;
  entries: Transaction[];
}

export interface TaxSummary {
  year: FinancialYear;
  sections: SectionSummary[];
  /** days left to invest in this year; null when the year is over (or not started) */
  daysLeft: number | null;
  /** untagged entries of the year whose name suggests a section */
  suggestions: { transaction: Transaction; section: TaxSection }[];
}

export function taxSummary(transactions: readonly Transaction[], year: FinancialYear, today: string): TaxSummary {
  const inYear = transactions.filter((item) => item.date >= year.start && item.date <= year.end);
  const sections = TAX_SECTIONS.map((section): SectionSummary => {
    const entries = inYear.filter((item) => item.taxSection === section);
    const total = sumMoney(entries.map((item) => item.amount));
    const limit = TAX_LIMITS[section];
    return {
      section,
      limit,
      total,
      room: round2(Math.max(0, limit - total)),
      percent: Math.min(100, Math.floor((total / limit) * 100)),
      entries,
    };
  });
  const suggestions = inYear.flatMap((transaction) => {
    if (transaction.taxSection || transaction.kind === 'income') return [];
    const section = suggestTaxSection(transaction.title);
    return section ? [{ transaction, section }] : [];
  });
  return {
    year,
    sections,
    daysLeft: today >= year.start && today <= year.end ? daysBetween(today, year.end) : null,
    suggestions,
  };
}

/**
 * When to nudge about 80C: 1 March of the current year, while there is still
 * room. Returns the date and the room, or null when there is nothing to say.
 */
export function taxReminder(summary: TaxSummary, today: string): { date: string; room: number } | null {
  const room = summary.sections.find((section) => section.section === '80C')?.room ?? 0;
  const date = `${summary.year.end.slice(0, 4)}-03-01`;
  return room > 0 && date > today ? { date, room } : null;
}
