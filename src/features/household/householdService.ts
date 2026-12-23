/**
 * Firestore access for households (lesson 25). The only file in this feature
 * that imports from 'firebase/firestore'.
 *
 * Three documents work together (see types.ts for the layout). Adding a
 * member touches two of them in ONE batch: the owner's household document
 * (what the rules check) and the member's index entry (how their app finds
 * the household). A batch is atomic, so there is never a member who can read
 * the ledger but cannot see it listed, or the reverse.
 *
 * Lesson 30 (release audit): every write here changes only the fields it is
 * about (`arrayUnion`, `arrayRemove`, `deleteField`, dotted keys, `merge`),
 * never the whole document rebuilt from Redux state. Two people editing the
 * same household at the same moment (the owner renaming while a member
 * leaves) can no longer undo each other's change.
 */
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import type { AuthUser } from '@/features/auth/types';
import { getDb } from '@/services/firebase';
import { normalizeEmail } from './ledger';
import { EMPTY_HOUSEHOLD, type Household, type MemberDetails, type Membership, type Profile } from './types';
import { currentStrings } from '@/i18n/locale';

type Unsubscribe = () => void;

function householdDoc(ownerUid: string) {
  return doc(getDb(), 'users', ownerUid, 'settings', 'household');
}
function membershipDoc(memberUid: string, ownerUid: string) {
  return doc(getDb(), 'memberships', memberUid, 'households', ownerUid);
}
// Lesson 30: the document id IS the normalised email, so a lookup is a get, never a query.
function emailIndexDoc(email: string) {
  return doc(getDb(), 'emailIndex', normalizeEmail(email));
}

const text = (value: unknown, fallback = '') => (typeof value === 'string' ? value : fallback);

function toHousehold(data: DocumentData | undefined): Household {
  if (!data) return EMPTY_HOUSEHOLD;
  const members = Array.isArray(data.members) ? data.members.filter((m): m is string => typeof m === 'string') : [];
  const rawDetails = (data.memberDetails ?? {}) as Record<string, Partial<MemberDetails>>;
  const memberDetails: Record<string, MemberDetails> = {};
  for (const uid of members) {
    const detail = rawDetails[uid] ?? {};
    memberDetails[uid] = { email: text(detail.email), name: text(detail.name), addedAt: text(detail.addedAt) };
  }
  return { name: text(data.name), members, memberDetails, updatedAt: text(data.updatedAt) };
}

/** The signed-in user's OWN household document (missing = no household yet). */
export function subscribeHousehold(
  uid: string,
  onData: (household: Household) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(householdDoc(uid), (snapshot) => onData(toHousehold(snapshot.data())), onError);
}

/** The ledgers other people have opened to the signed-in user. */
export function subscribeMemberships(
  uid: string,
  onData: (items: Membership[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    collection(getDb(), 'memberships', uid, 'households'),
    (snapshot) =>
      onData(
        snapshot.docs.map((d) => {
          const data = d.data();
          return {
            ownerUid: d.id,
            ownerName: text(data.ownerName),
            householdName: text(data.householdName, currentStrings().household.sharedLedger),
            addedAt: text(data.addedAt),
          };
        }),
      ),
    onError,
  );
}

/**
 * Lesson 30: the invite lookup is ONE document per verified email, so finding a
 * person is a `get` by id and never a query over everyone. Written on every
 * sign-in once Firebase has verified the address: the rules insist on
 * `email_verified`, so an unverified account cannot claim someone else's email.
 * Best effort: a denied write only means nobody can invite this person yet.
 */
export async function publishEmailIndex(user: AuthUser): Promise<void> {
  if (!user.email || !user.emailVerified) return;
  await setDoc(
    emailIndexDoc(user.email),
    { uid: user.uid, displayName: user.displayName ?? '', updatedAt: new Date().toISOString() },
    { merge: true },
  );
}

/** null = nobody with that VERIFIED email has signed in to the app yet. */
export async function findProfileByEmail(email: string): Promise<Profile | null> {
  const snapshot = await getDoc(emailIndexDoc(email));
  if (!snapshot.exists()) return null;
  const data = snapshot.data();
  const uid = text(data.uid);
  if (!uid) return null;
  return { uid, email: normalizeEmail(email), displayName: text(data.displayName) };
}

export interface AddMemberInput {
  owner: AuthUser;
  household: Household;
  /** the name to give the household if it has none yet */
  defaultName: string;
  member: Profile;
}

/**
 * One batch: the household document (what the rules check) and the member's
 * index entry (discovery). `merge` creates the household on the first invite;
 * `arrayUnion` and the nested `memberDetails` map add exactly this member; the
 * name is written only while the household has none, so a rename happening at
 * the same moment on another device is not overwritten with a stale one.
 */
export async function addMember({ owner, household, defaultName, member }: AddMemberInput): Promise<void> {
  const now = new Date().toISOString();
  const name = household.name || defaultName;
  const batch = writeBatch(getDb());
  batch.set(
    householdDoc(owner.uid),
    {
      ...(household.name ? {} : { name }),
      members: arrayUnion(member.uid),
      memberDetails: { [member.uid]: { email: member.email, name: member.displayName, addedAt: now } },
      updatedAt: now,
    },
    { merge: true },
  );
  batch.set(membershipDoc(member.uid, owner.uid), {
    ownerUid: owner.uid,
    ownerName: owner.displayName ?? '',
    householdName: name,
    addedAt: now,
  });
  await batch.commit();
}

/** The owner takes someone out: their uid, their details, their index entry, in one batch. */
export async function removeMember(ownerUid: string, memberUid: string): Promise<void> {
  const batch = writeBatch(getDb());
  batch.update(householdDoc(ownerUid), {
    members: arrayRemove(memberUid),
    [`memberDetails.${memberUid}`]: deleteField(),
    updatedAt: new Date().toISOString(),
  });
  batch.delete(membershipDoc(memberUid, ownerUid));
  await batch.commit();
}

/**
 * "Leave" (lesson 29), run by the MEMBER: take my uid out of the owner's member list and delete my
 * own index entry, in one batch. `arrayRemove` and `deleteField` change only those fields, which is
 * exactly what the security rule (`leavingOnly`) allows a member to do. Needs the rules from
 * firestore.rules to be published; older rules answer permission-denied.
 */
export async function leaveHousehold(ownerUid: string, memberUid: string): Promise<void> {
  const batch = writeBatch(getDb());
  batch.update(householdDoc(ownerUid), {
    members: arrayRemove(memberUid),
    [`memberDetails.${memberUid}`]: deleteField(),
    updatedAt: new Date().toISOString(),
  });
  batch.delete(membershipDoc(memberUid, ownerUid));
  await batch.commit();
}

/** Renames the household and every member's index entry, in one batch; nothing else is touched. */
export async function renameHousehold(ownerUid: string, household: Household, name: string): Promise<void> {
  const batch = writeBatch(getDb());
  batch.set(householdDoc(ownerUid), { name, updatedAt: new Date().toISOString() }, { merge: true });
  for (const memberUid of household.members) {
    batch.set(membershipDoc(memberUid, ownerUid), { householdName: name }, { merge: true });
  }
  await batch.commit();
}
