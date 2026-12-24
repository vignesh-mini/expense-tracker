/**
 * What deleting an account removes (lesson 31, Google Play's "User Data"
 * policy), decided as DATA.
 *
 * `accountDeletion.ts` walks this plan with Firestore; this module only works
 * out the list, so a test can check "the email index entry is in the plan only
 * when the account has an email, under the normalised address" without an
 * emulator. The same split as `planRestore` (lesson 24) and `planProcessing`
 * (lesson 18): decide in a pure function, act in a service.
 *
 * The paths mirror the data layout at the top of firestore.rules. When a
 * lesson adds a collection under users/{uid}, add it to USER_COLLECTIONS, or a
 * deleted account leaves it behind.
 */
import { normalizeEmail } from '@/features/household/ledger';
import type { Membership } from '@/features/household/types';

/** A Firestore path as segments: ['users', uid, 'expenses']. A tuple, so `collection(db, ...path)` type-checks. */
export type FirestorePath = [string, ...string[]];

/**
 * The per-user collections; every document in each goes, in batches. Rules
 * FIRST: the recurring processor (lesson 18) re-creates a due entry the moment
 * it sees one missing, so the rules must be gone before the transactions are.
 */
export const USER_COLLECTIONS = ['recurring', 'expenses', 'accounts', 'loans', 'goals', 'holdings'] as const;

/** The fixed-id documents under users/{uid}/settings. */
export const SETTINGS_DOCUMENTS = ['budget', 'categories', 'household', 'profile'] as const;

export interface DeletionInput {
  uid: string;
  email: string | null;
  /** ledgers other people opened to this user (state.household.memberships) */
  memberships: readonly Membership[];
  /** the uids in this user's own household (state.household.household.members) */
  householdMembers: readonly string[];
}

export interface DeletionPlan {
  /** owners whose households I leave first, so they do not keep a member who no longer exists */
  leaveOwnerUids: string[];
  /** members I take out of my household, so they do not keep a "Shared ledger" row that opens nothing */
  removeMemberUids: string[];
  /** collections emptied document by document, in this order */
  collections: FirestorePath[];
  /** single documents, deleted after the collections */
  documents: FirestorePath[];
}

export function planAccountDeletion({ uid, email, memberships, householdMembers }: DeletionInput): DeletionPlan {
  const address = email ? normalizeEmail(email) : '';
  return {
    leaveOwnerUids: unique(memberships.map((m) => m.ownerUid).filter((owner) => owner && owner !== uid)),
    removeMemberUids: unique(householdMembers.filter((member) => member && member !== uid)),
    collections: [
      ...USER_COLLECTIONS.map((name): FirestorePath => ['users', uid, name]),
      // My index of shared ledgers, swept last: "leave" cannot touch a household whose owner is already gone.
      ['memberships', uid, 'households'],
    ],
    documents: [
      ...SETTINGS_DOCUMENTS.map((name): FirestorePath => ['users', uid, 'settings', name]),
      ['profiles', uid],
      ...(address ? [['emailIndex', address] as FirestorePath] : []),
    ],
  };
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}
