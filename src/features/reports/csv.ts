/**
 * CSV export (lesson 22), PURE: transactions plus name lookups in, one string
 * out. Nothing here knows about files or the share sheet; that is
 * exportService.ts. Keeping the text generation pure means csv.test.ts can
 * check escaping and column order without touching the file system.
 *
 * Format choices, each for a reason:
 *   - a UTF-8 byte order mark, so Excel on Windows shows ₹ and Tamil titles
 *   - CRLF line ends, which every spreadsheet app accepts
 *   - ids resolved to names (account, loan, goal), because the file is for a
 *     human, not for re-import
 *   - amounts always positive with a `kind` column, like the app's own model
 */
import type { Transaction } from '@/features/expenses/types';

export const CSV_COLUMNS = [
  'date',
  'kind',
  'title',
  'amount',
  'category',
  'account',
  'to_account',
  'note',
  'recurring',
  'loan',
  'goal',
] as const;

export interface CsvNames {
  accounts: Record<string, string>;
  categories: Record<string, string>;
  loans: Record<string, string>;
  goals: Record<string, string>;
}

/** Quotes a field when it holds a comma, a quote or a line break; doubles inner quotes. */
export function csvEscape(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

const BOM = '﻿';

export function toCsv(transactions: Transaction[], names: CsvNames): string {
  const name = (map: Record<string, string>, id: string | null) => (id ? (map[id] ?? id) : '');
  const rows = [...transactions]
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    .map((item) =>
      [
        item.date,
        item.kind,
        item.title,
        item.amount.toFixed(2),
        names.categories[item.category] ?? item.category,
        name(names.accounts, item.accountId),
        name(names.accounts, item.toAccountId),
        item.note,
        item.recurringId ? 'yes' : '',
        name(names.loans, item.loanId),
        name(names.goals, item.goalId),
      ]
        .map(csvEscape)
        .join(','),
    );
  return `${BOM}${[CSV_COLUMNS.join(','), ...rows].join('\r\n')}\r\n`;
}

/** "kanaku-vazhaku-2026-12.csv" or "kanaku-vazhaku-all.csv": no spaces, no surprises in a share sheet. */
export function csvFileName(scope: string): string {
  return `kanaku-vazhaku-${scope.replace(/[^0-9a-z-]/gi, '')}.csv`;
}
