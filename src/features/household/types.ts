/**
 * Household sharing (lesson 25): several people, one ledger.
 *
 * Design choice: a household IS the owner's ledger. There is no separate
 * `households/{id}` tree and no migration; the owner's `users/{uid}` data is
 * opened to the people listed in `users/{uid}/settings/household.members`,
 * and the security rules check that list with a `get()`. A member's app can
 * switch between "My ledger" and the household, so everyone keeps a private
 * ledger as well.
 *
 * Firestore layout:
 *   users/{ownerUid}/settings/household        { name, members: [uid], memberDetails }
 *   memberships/{memberUid}/households/{ownerUid}  { ownerUid, ownerName, householdName }   the member's index
 *   emailIndex/{email}                         { uid, displayName }     lesson 30: so an owner can invite a VERIFIED email by one get
 *   profiles/{uid}                             legacy (lesson 25); owner-only now
 */
export interface MemberDetails {
  email: string;
  name: string;
  addedAt: string;
}

export interface Household {
  name: string;
  /** uids, the field the security rules check */
  members: string[];
  memberDetails: Record<string, MemberDetails>;
  updatedAt: string;
}

export const EMPTY_HOUSEHOLD: Household = { name: '', members: [], memberDetails: {}, updatedAt: '' };

/** One row of memberships/{me}/households: a ledger someone opened to me. */
export interface Membership {
  ownerUid: string;
  ownerName: string;
  householdName: string;
  addedAt: string;
}

export interface Profile {
  uid: string;
  email: string;
  displayName: string;
}

/** Which ledger the app is showing right now. */
export interface LedgerScope {
  uid: string;
  /** true when it is the signed-in user's own ledger */
  own: boolean;
  label: string;
}
