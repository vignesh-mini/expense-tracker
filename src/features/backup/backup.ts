/**
 * Backup and restore (lesson 24), the PURE half: what a backup file contains,
 * how to write one, how to read one back without trusting it, and what a
 * restore would do. No files, no Firestore, no clock (the timestamp is a
 * parameter), so backup.test.ts covers every rule.
 *
 * The file is plain JSON with a marker, a version and the data. Ids are kept,
 * which is what makes a restore idempotent: writing a record by its id twice
 * leaves one record, not two.
 */
import type { Account } from '@/features/accounts/types';
import type { Budget } from '@/features/budgets/types';
import type { CustomCategory } from '@/features/categories/types';
import type { Transaction } from '@/features/expenses/types';
import type { Goal } from '@/features/goals/types';
import type { Holding } from '@/features/investments/types';
import type { Loan } from '@/features/loans/types';
import type { RecurringRule } from '@/features/recurring/types';
import { currentStrings } from '@/i18n/locale';

/**
 * The format's id inside every backup file. It keeps the app's first name on purpose: files
 * exported before the rename to KaasuPlan must still restore. Only the FILE name follows the brand.
 */
export const BACKUP_APP = 'kanaku-vazhaku';
const FILE_PREFIX = 'kaasuplan';
export const BACKUP_VERSION = 1;

export interface BackupData {
  transactions: Transaction[];
  accounts: Account[];
  recurring: RecurringRule[];
  loans: Loan[];
  goals: Goal[];
  /** lesson 54; older files have none (see OPTIONAL_LISTS) */
  holdings: Holding[];
  categories: CustomCategory[];
  /**
   * Category ids removed from the pickers (Manage categories). Added after version 1 shipped,
   * so an older file simply has none: `parseBackup` defaults it to [] and the version stays 1.
   */
  hiddenCategories: string[];
  budget: Budget;
}

export interface Backup {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  data: BackupData;
}

export type BackupCollection = Exclude<keyof BackupData, 'budget' | 'hiddenCategories'>;

/** The lists in a backup, in display order; their names are in the dictionary (`t.backup.collections`). */
export const BACKUP_COLLECTIONS: { key: BackupCollection }[] = [
  { key: 'transactions' },
  { key: 'accounts' },
  { key: 'recurring' },
  { key: 'loans' },
  { key: 'goals' },
  { key: 'holdings' },
  { key: 'categories' },
];

/**
 * Lists added after version 1 shipped. A file without one is an older backup, not a broken one:
 * the list reads as empty and the version stays 1 (the same rule as hiddenCategories).
 */
const OPTIONAL_LISTS: ReadonlySet<BackupCollection> = new Set(['holdings']);

export function buildBackup(data: BackupData, exportedAt: string): Backup {
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt, data };
}

/** Pretty-printed, so a curious user can open it in any text editor and read it. */
export function serializeBackup(backup: Backup): string {
  return JSON.stringify(backup, null, 2);
}

/** "kaasuplan-backup-2026-12-14.json" */
export function backupFileName(exportedAt: string): string {
  return `${FILE_PREFIX}-backup-${exportedAt.slice(0, 10)}.json`;
}

export type ParseOutcome = { ok: true; backup: Backup; warnings: string[] } | { ok: false; reason: string };

type Dict = { [key: string]: unknown };

const isRecord = (value: unknown): value is Dict => typeof value === 'object' && value !== null;
const hasId = (value: unknown): value is Dict & { id: string } =>
  isRecord(value) && typeof value.id === 'string' && value.id.length > 0;

/** The minimum each record needs to be worth restoring; everything else gets a default in the app. */
const RECORD_CHECKS: Record<BackupCollection, (item: Dict & { id: string }) => boolean> = {
  transactions: (item) => typeof item.amount === 'number' && typeof item.date === 'string' && item.date.length === 10,
  accounts: (item) => typeof item.name === 'string',
  recurring: (item) => typeof item.title === 'string' && typeof item.amount === 'number',
  loans: (item) => typeof item.title === 'string',
  goals: (item) => typeof item.title === 'string',
  holdings: (item) => typeof item.name === 'string',
  categories: (item) => typeof item.name === 'string',
};

/**
 * Reads a backup back WITHOUT trusting it: wrong app, newer version, missing
 * lists or a broken budget are refused outright; individual records that do
 * not pass their check are dropped and reported, so one odd row never blocks
 * the other thousand.
 */
export function parseBackup(text: string): ParseOutcome {
  let parsed: unknown;
  // The reasons and warnings are shown to the user, so they are read in the current language.
  const t = currentStrings().backup;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: t.reasons.notJson };
  }
  if (!isRecord(parsed) || parsed.app !== BACKUP_APP) return { ok: false, reason: t.reasons.notBackup };
  if (typeof parsed.version !== 'number' || parsed.version > BACKUP_VERSION) {
    return { ok: false, reason: t.reasons.newer };
  }
  const data = parsed.data;
  if (!isRecord(data)) return { ok: false, reason: t.reasons.noData };
  if (!isRecord(data.budget) || !isRecord(data.budget.categoryLimits)) {
    return { ok: false, reason: t.reasons.noBudget };
  }

  const warnings: string[] = [];
  const lists = {} as { [K in BackupCollection]: BackupData[K] };
  for (const { key } of BACKUP_COLLECTIONS) {
    const raw = OPTIONAL_LISTS.has(key) && data[key] === undefined ? [] : data[key];
    if (!Array.isArray(raw)) return { ok: false, reason: t.reasons.noList(t.collections[key]) };
    const kept = raw.filter((item): item is Dict & { id: string } => hasId(item) && RECORD_CHECKS[key](item));
    if (kept.length < raw.length) warnings.push(t.skipped(raw.length - kept.length, raw.length, t.collections[key]));
    (lists as { [K in BackupCollection]: unknown })[key] = kept;
  }

  const budget = data.budget as unknown as Budget;
  const hiddenCategories = Array.isArray(data.hiddenCategories)
    ? data.hiddenCategories.filter((id): id is string => typeof id === 'string' && id.length > 0)
    : [];
  return {
    ok: true,
    warnings,
    backup: {
      app: BACKUP_APP,
      version: parsed.version,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : '',
      data: { ...lists, hiddenCategories, budget },
    },
  };
}

export interface RestoreLine {
  key: BackupCollection;
  /** records whose id is not in the account yet */
  add: number;
  /** records that overwrite an existing id */
  replace: number;
}

export interface RestorePlan {
  lines: RestoreLine[];
  /** records across all collections, plus one for the budget document */
  total: number;
}

/** What a restore would do against the ids already in the account. Same-id = replace; new id = add. */
export function planRestore(backup: Backup, existingIds: { [K in BackupCollection]: string[] }): RestorePlan {
  const lines = BACKUP_COLLECTIONS.map(({ key }) => {
    const known = new Set(existingIds[key]);
    const items = backup.data[key] as { id: string }[];
    const replace = items.filter((item) => known.has(item.id)).length;
    return { key, add: items.length - replace, replace };
  });
  return { lines, total: lines.reduce((sum, line) => sum + line.add + line.replace, 0) + 1 };
}
