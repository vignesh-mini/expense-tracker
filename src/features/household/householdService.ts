/**
 * Firestore access for households (lesson 25). The only file in this feature
 * that imports from 'firebase/firestore'.
 *
 * Three documents work together (see types.ts for the layout). Adding a
 * member touches two of them in ONE batch: the owner's household document
 * (what the rules check) and the member's index entry (how their app finds
 * the household). A batch is atomic, so there is never a member who can read
 * the ledger but cannot see it listed, or the reverse.
 */
import {
  arrayRemove,
  collection,
  deleteField,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import type { AuthUser } from '@/features/auth/types';
import { getDb } from '@/services/firebase';
import { normalizeEmail } from './ledger';
import { EMPTY_HOUSEHOLD, type Household, type MemberDetails, type Membership, type Profile } from './types';

type Unsubscribe = () => void;

function householdDoc(ownerUid: string) {
  return doc(getDb(), 'users', ownerUid, 'settings', 'household');
}
function membershipDoc(memberUid: string, ownerUid: string) {
  return doc(getDb(), 'memberships', memberUid, 'households', ownerUid);
}
function profileDoc(uid: string) {
  return doc(getDb(), 'profiles', uid);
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
            householdName: text(data.householdName, 'Shared ledger'),
            addedAt: text(data.addedAt),
          };
        }),
      ),
    onError,
  );
}

/** Written on every sign-in, so an owner can find this person by email. `merge` keeps unknown fields. */
export async function upsertProfile(user: AuthUser): Promise<void> {
  if (!user.email) return;
  await setDoc(
    profileDoc(user.uid),
    { email: normalizeEmail(user.email), displayName: user.displayName ?? '', updatedAt: new Date().toISOString() },
    { merge: true },
  );
}

export async function findProfileByEmail(email: string): Promise<Profile | null> {
  const snapshot = await getDocs(
    query(collection(getDb(), 'profiles'), where('email', '==', normalizeEmail(email)), limit(1)),
  );
  const found = snapshot.docs[0];
  if (!found) return null;
  const data = found.data();
  return { uid: found.id, email: text(data.email), displayName: text(data.displayName) };
}

export interface AddMemberInput {
  owner: AuthUser;
  household: Household;
  /** the name to give the household if it has none yet */
  defaultName: string;
  member: Profile;
}

/** One batch: the household document (rules) and the member's index entry (discovery). */
export async function addMember({ owner, household, defaultName, member }: AddMemberInput): Promise<Household> {
  const now = new Date().toISOString();
  const name = household.name || defaultName;
  const next: Household = {
    name,
    members: household.members.includes(member.uid) ? household.members : [...household.members, member.uid],
    memberDetails: {
      ...household.memberDetails,
      [member.uid]: { email: member.email, name: member.displayName, addedAt: now },
    },
    updatedAt: now,
  };
  const batch = writeBatch(getDb());
  batch.set(householdDoc(owner.uid), next);
  batch.set(membershipDoc(member.uid, owner.uid), {
    ownerUid: owner.uid,
    ownerName: owner.displayName ?? '',
    householdName: name,
    addedAt: now,
  });
  await batch.commit();
  return next;
}

export async function removeMember(ownerUid: string, household: Household, memberUid: string): Promise<Household> {
  const { [memberUid]: _removed, ...memberDetails } = household.memberDetails;
  const next: Household = {
    ...household,
    members: household.members.filter((uid) => uid !== memberUid),
    memberDetails,
    updatedAt: new Date().toISOString(),
  };
  const batch = writeBatch(getDb());
  batch.set(householdDoc(ownerUid), next);
  batch.delete(membershipDoc(memberUid, ownerUid));
  await batch.commit();
  return next;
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

/** Renames the household and every member's index entry, in one batch. */
export async function renameHousehold(ownerUid: string, household: Household, name: string): Promise<Household> {
  const next: Household = { ...household, name, updatedAt: new Date().toISOString() };
  const batch = writeBatch(getDb());
  batch.set(householdDoc(ownerUid), next);
  for (const memberUid of household.members) {
    batch.set(membershipDoc(memberUid, ownerUid), { householdName: name }, { merge: true });
  }
  await batch.commit();
  return next;
}
