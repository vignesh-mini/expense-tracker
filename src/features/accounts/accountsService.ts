/**
 * Firestore access for accounts. The only file in this feature that imports
 * from 'firebase/firestore'.
 *
 * Data model:  users/{uid}/accounts/{accountId}
 *
 * A sub-collection (one document per account) rather than an array in a
 * settings document, because accounts are referenced BY ID from thousands of
 * transactions and edited one at a time. Compare with custom categories
 * (lesson 13), which are few, always loaded together, and so live in one array.
 */
import {
  setDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  updateDoc,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { getDb } from '@/services/firebase';
import { deleteInBatches } from '@/services/firestoreBatch';
import { queued } from '@/services/writes';
import { sortByCreatedAt } from '@/utils/order';
import { ACCOUNT_TYPES, type Account, type AccountInput, type AccountType } from './types';

function accountsCollection(uid: string) {
  return collection(getDb(), 'users', uid, 'accounts');
}

function toDay(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 31 ? value : null;
}

function toAccount(snapshot: QueryDocumentSnapshot<DocumentData>): Account {
  const data = snapshot.data();
  const type = (ACCOUNT_TYPES as readonly string[]).includes(String(data.type)) ? (data.type as AccountType) : 'cash';
  const opening = Number(data.openingBalance);
  return {
    id: snapshot.id,
    name: String(data.name ?? 'Account'),
    type,
    openingBalance: Number.isFinite(opening) ? opening : 0,
    lastDigits: typeof data.lastDigits === 'string' && /^\d{3,6}$/.test(data.lastDigits) ? data.lastDigits : null,
    // Lesson 41: anything that is not a sensible day or amount reads as "not set".
    statementDay: toDay(data.statementDay),
    dueDay: toDay(data.dueDay),
    creditLimit: typeof data.creditLimit === 'number' && data.creditLimit > 0 ? data.creditLimit : null,
    // Lesson 50: only an explicit false switches it off; older documents count.
    emergency: data.emergency === false ? false : null,
    createdAt: String(data.createdAt ?? ''),
    updatedAt: String(data.updatedAt ?? ''),
  };
}

/** Live list (lesson 23); see expensesService.subscribeExpenses for the idea. */
export function subscribeAccounts(
  uid: string,
  onData: (items: Account[]) => void,
  onError: (error: unknown) => void,
): () => void {
  // No server `orderBy` (audit M3): a query ordered by a field silently drops documents that lack
  // it, so the list is sorted here instead (utils/order.ts), oldest first exactly as before.
  return onSnapshot(
    accountsCollection(uid),
    (snapshot) => onData(sortByCreatedAt(snapshot.docs.map(toAccount))),
    onError,
  );
}

export async function addAccount(uid: string, input: AccountInput): Promise<Account> {
  const now = new Date().toISOString();
  const data = { ...input, createdAt: now, updatedAt: now };
  const ref = doc(accountsCollection(uid));
  await queued(setDoc(ref, data));
  return { id: ref.id, ...data };
}

export interface AccountUpdate {
  id: string;
  changes: Partial<AccountInput>;
}

export interface AccountUpdateResult {
  id: string;
  changes: Partial<AccountInput> & { updatedAt: string };
}

export async function updateAccount(uid: string, { id, changes }: AccountUpdate): Promise<AccountUpdateResult> {
  const patch = { ...changes, updatedAt: new Date().toISOString() };
  await queued(updateDoc(doc(accountsCollection(uid), id), patch));
  return { id, changes: patch };
}

/**
 * Deleting an account does NOT touch its transactions: they keep the old id
 * and render as "Unknown account". Reassigning them is an exercise.
 */
export async function deleteAccount(uid: string, id: string): Promise<string> {
  await queued(deleteDoc(doc(accountsCollection(uid), id)));
  return id;
}

/** Deletes every given account in batches of 400 (Data tools; see services/firestoreBatch.ts). */
export async function deleteAccounts(uid: string, ids: string[]): Promise<string[]> {
  await deleteInBatches(ids.map((id) => doc(accountsCollection(uid), id)));
  return ids;
}

/**
 * Several opening balances in ONE batch (the Set balances screen): either every
 * account moves to its new starting point or none does, so the net worth never
 * shows a half-corrected mix.
 */
export async function setOpeningBalances(
  uid: string,
  updates: readonly { id: string; openingBalance: number }[],
): Promise<void> {
  if (updates.length === 0) return;
  const batch = writeBatch(getDb());
  const updatedAt = new Date().toISOString();
  for (const { id, openingBalance } of updates) {
    batch.update(doc(accountsCollection(uid), id), { openingBalance, updatedAt });
  }
  await queued(batch.commit());
}
