/**
 * Firestore access for goals. The only file in this feature that imports
 * from 'firebase/firestore'.
 *
 * Data model:  users/{uid}/goals/{goalId}      the target
 *              contributions = transactions with `goalId`
 */
import {
  setDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  updateDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { getDb } from '@/services/firebase';
import { deleteInBatches } from '@/services/firestoreBatch';
import { queued } from '@/services/writes';
import { sortByCreatedAt } from '@/utils/order';
import { GOAL_COLOR_CHOICES, GOAL_ICON_CHOICES, type Goal, type GoalInput, type IoniconName } from './types';

function goalsCollection(uid: string) {
  return collection(getDb(), 'users', uid, 'goals');
}

const KNOWN_ICONS = new Set<string>(GOAL_ICON_CHOICES);

function toGoal(snapshot: QueryDocumentSnapshot<DocumentData>): Goal {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    title: typeof data.title === 'string' ? data.title : 'Goal',
    targetAmount: Number(data.targetAmount ?? 0),
    targetDate: typeof data.targetDate === 'string' && data.targetDate.length === 10 ? data.targetDate : null,
    startingAmount: Number(data.startingAmount ?? 0),
    icon: KNOWN_ICONS.has(String(data.icon)) ? (data.icon as IoniconName) : GOAL_ICON_CHOICES[0],
    color: typeof data.color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(data.color) ? data.color : GOAL_COLOR_CHOICES[0],
    note: typeof data.note === 'string' ? data.note : '',
    closed: data.closed === true,
    repeatYearly: data.repeatYearly === true,
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
  };
}

/** Live list (lesson 23); see expensesService.subscribeExpenses for the idea. */
export function subscribeGoals(
  uid: string,
  onData: (items: Goal[]) => void,
  onError: (error: unknown) => void,
): () => void {
  // No server `orderBy` (audit M3): see accountsService.subscribeAccounts; sorted in utils/order.ts.
  return onSnapshot(goalsCollection(uid), (snapshot) => onData(sortByCreatedAt(snapshot.docs.map(toGoal))), onError);
}

export async function addGoal(uid: string, input: GoalInput): Promise<Goal> {
  const now = new Date().toISOString();
  const data = { ...input, createdAt: now, updatedAt: now };
  const ref = doc(goalsCollection(uid));
  await queued(setDoc(ref, data));
  return { id: ref.id, ...data };
}

export interface GoalUpdate {
  id: string;
  changes: Partial<GoalInput>;
}

export interface GoalUpdateResult {
  id: string;
  changes: Partial<GoalInput> & { updatedAt: string };
}

export async function updateGoal(uid: string, { id, changes }: GoalUpdate): Promise<GoalUpdateResult> {
  const patch = { ...changes, updatedAt: new Date().toISOString() };
  await queued(updateDoc(doc(goalsCollection(uid), id), patch));
  return { id, changes: patch };
}

/** Contributions keep their goalId; they are ordinary savings entries and stay in history. */
export async function deleteGoal(uid: string, id: string): Promise<string> {
  await queued(deleteDoc(doc(goalsCollection(uid), id)));
  return id;
}

/** Deletes every given goal in batches of 400 (Data tools; see services/firestoreBatch.ts). */
export async function deleteGoals(uid: string, ids: string[]): Promise<string[]> {
  await deleteInBatches(ids.map((id) => doc(goalsCollection(uid), id)));
  return ids;
}
