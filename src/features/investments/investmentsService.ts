/**
 * Firestore access for investments (lesson 54). The only file in this feature
 * that imports from 'firebase/firestore'.
 *
 * Data model:  users/{uid}/holdings/{holdingId}   name, type, starting amount, value
 *              money in / out = transactions with `holdingId`
 *
 * A collection of its own, like goals: holdings are referenced by id from
 * transactions and edited one at a time (the value, every month or so).
 */
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { getDb } from '@/services/firebase';
import { queued } from '@/services/writes';
import { isValidISODate } from '@/utils/format';
import { sortByCreatedAt } from '@/utils/order';
import { HOLDING_TYPES, type Holding, type HoldingInput, type HoldingType } from './types';

function holdingsCollection(uid: string) {
  return collection(getDb(), 'users', uid, 'holdings');
}

const money = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0);

function toHolding(snapshot: QueryDocumentSnapshot<DocumentData>): Holding {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    name: typeof data.name === 'string' && data.name.trim() ? data.name : 'Investment',
    type: (HOLDING_TYPES as readonly string[]).includes(data.type) ? (data.type as HoldingType) : 'other',
    startingInvested: money(data.startingInvested),
    currentValue: money(data.currentValue),
    valueDate: typeof data.valueDate === 'string' && isValidISODate(data.valueDate) ? data.valueDate : '',
    note: typeof data.note === 'string' ? data.note : '',
    closed: data.closed === true,
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
  };
}

/** Live list (lesson 23); see expensesService.subscribeExpenses for the idea. */
export function subscribeHoldings(
  uid: string,
  onData: (items: Holding[]) => void,
  onError: (error: unknown) => void,
): () => void {
  // No server `orderBy` (audit M3): sorted in utils/order.ts.
  return onSnapshot(
    holdingsCollection(uid),
    (snapshot) => onData(sortByCreatedAt(snapshot.docs.map(toHolding))),
    onError,
  );
}

export async function addHolding(uid: string, input: HoldingInput): Promise<Holding> {
  const now = new Date().toISOString();
  const data = { ...input, createdAt: now, updatedAt: now };
  const ref = doc(holdingsCollection(uid));
  await queued(setDoc(ref, data));
  return { id: ref.id, ...data };
}

export interface HoldingUpdate {
  id: string;
  changes: Partial<HoldingInput>;
}

export async function updateHolding(uid: string, { id, changes }: HoldingUpdate): Promise<string> {
  await queued(updateDoc(doc(holdingsCollection(uid), id), { ...changes, updatedAt: new Date().toISOString() }));
  return id;
}

/** Tagged entries keep their holdingId; they are ordinary investment entries and stay in history. */
export async function deleteHolding(uid: string, id: string): Promise<string> {
  await queued(deleteDoc(doc(holdingsCollection(uid), id)));
  return id;
}
