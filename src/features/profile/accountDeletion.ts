/**
 * Account deletion (lesson 31). Google Play's "User Data" policy says an app
 * with sign-up must let people delete their account IN the app, and must also
 * publish a web address where a deletion can be requested without the app
 * (the privacy page covers that second path; this file is the first). "Delete
 * all data" in Data tools is not enough: the sign-in itself has to go.
 *
 * The only file in this feature that imports firebase/auth AND
 * firebase/firestore, because the job spans both: the user's documents live in
 * Firestore, the user lives in Auth. Four steps, each safe to run again, so a
 * retry after a dropped connection carries on from where it stopped:
 *
 *   a. re-authenticate   a wrong password fails here, before anything is
 *                        touched; `deleteUser` demands a recent sign-in anyway
 *   b. untangle          leave every ledger shared with me, take every member
 *                        out of mine, so nobody keeps a "Shared ledger" row
 *                        that opens nothing
 *   c. wipe              every document under users/{uid}, my membership
 *                        index, the legacy profile and the email index entry;
 *                        the list comes from deletionPlan.ts
 *   d. deleteUser        the auth listener (useAuthListener) sees the session
 *                        end and the app lands on Login by itself. No slice is
 *                        patched: there is nobody left to show the data to.
 *
 * Client-side deletion is the honest minimum for a project without Cloud
 * Functions (they need the paid plan). With Functions, an auth `onDelete`
 * trigger would do step c on the server, and a web form could call it too.
 */
import { FirebaseError } from 'firebase/app';
import { deleteUser, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { collection, doc, getDocs } from 'firebase/firestore';
import type { AuthUser } from '@/features/auth/types';
import * as householdService from '@/features/household/householdService';
import type { Membership } from '@/features/household/types';
import { getDb, getFirebaseAuth } from '@/services/firebase';
import { deleteInBatches } from '@/services/firestoreBatch';
import { planAccountDeletion } from './deletionPlan';
import { currentStrings } from '@/i18n/locale';

export interface DeleteAccountInput {
  user: AuthUser;
  /** typed again on the Delete account screen; never stored */
  password: string;
  memberships: readonly Membership[];
  householdMembers: readonly string[];
}

export async function deleteAccountEverywhere({
  user,
  password,
  memberships,
  householdMembers,
}: DeleteAccountInput): Promise<void> {
  const current = getFirebaseAuth().currentUser;
  if (!current || current.uid !== user.uid) throw new Error(currentStrings().deleteAccount.notSignedIn);
  if (!current.email) throw new Error(currentStrings().deleteAccount.noEmail);

  // a. Prove it is you. Firebase answers auth/invalid-credential for a wrong password.
  await reauthenticateWithCredential(current, EmailAuthProvider.credential(current.email, password));

  const plan = planAccountDeletion({ uid: current.uid, email: current.email, memberships, householdMembers });

  // b. Households. A member cannot tell "the owner's household is gone" from "I was removed
  //    already": the rules answer permission-denied to both, and in both cases there is nothing
  //    left to leave, so that answer is skipped and the index sweep in step c tidies my row.
  //    Removing a member fails only with not-found (my own household document already deleted
  //    by an earlier attempt), which is the same "nothing left to do".
  for (const ownerUid of plan.leaveOwnerUids) {
    await householdService.leaveHousehold(ownerUid, current.uid).catch(tolerate('permission-denied', 'not-found'));
  }
  for (const memberUid of plan.removeMemberUids) {
    await householdService.removeMember(current.uid, memberUid).catch(tolerate('not-found'));
  }

  // c. The data. `getDocs` reads the ids from the SERVER (the Redux lists may be stale or
  //    cached, lesson 23), and every batch WAITS for the server: a delete still queued when the
  //    token is revoked in step d would be sent unauthenticated and refused. Deleting a missing
  //    document is a no-op, so the fixed-id documents need no existence check.
  const db = getDb();
  for (const path of plan.collections) {
    const snapshot = await getDocs(collection(db, ...path));
    await deleteInBatches(
      snapshot.docs.map((d) => d.ref),
      { waitForServer: true },
    );
  }
  await deleteInBatches(
    plan.documents.map((path) => doc(db, ...path)),
    { waitForServer: true },
  );

  // d. The account itself. Firebase signs the device out as part of this.
  await deleteUser(current);
}

/** `.catch(tolerate('not-found'))`: those codes mean "already done"; anything else still throws. */
function tolerate(...codes: string[]) {
  return (error: unknown): void => {
    if (error instanceof FirebaseError && codes.includes(error.code)) return;
    throw error;
  };
}
