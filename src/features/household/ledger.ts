/**
 * The pure rules of ledger selection (lesson 25), tested in ledger.test.ts.
 */
import type { Membership } from './types';
import { currentStrings } from '@/i18n/locale';

type LoadStatus = 'idle' | 'loading' | 'cached' | 'succeeded' | 'failed';

/**
 * Which ledger to show. The stored choice wins until the memberships have
 * loaded; once they have, a choice that is no longer shared (the owner
 * removed us) falls back to the user's own ledger instead of an empty,
 * permission-denied screen.
 */
export function resolveLedgerUid(
  ownUid: string | null,
  activeUid: string | null,
  memberships: Membership[],
  membershipsStatus: LoadStatus,
): string | null {
  if (!ownUid) return null;
  if (!activeUid || activeUid === ownUid) return ownUid;
  if (membershipsStatus === 'succeeded' && !memberships.some((m) => m.ownerUid === activeUid)) return ownUid;
  return activeUid;
}

/** Emails are compared lower-cased and trimmed, on write and on lookup. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** "Vignesh's household", or "My household" when the account has no display name. */
export function defaultHouseholdName(displayName: string | null): string {
  const first = (displayName ?? '').trim().split(' ')[0];
  // Stored as the household's name when the first member is added, so it is written in the current language.
  const t = currentStrings().household;
  return first ? t.defaultName(first) : t.myHousehold;
}
