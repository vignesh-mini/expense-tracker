/**
 * Firestore access for loans. The only file in this feature that imports
 * from 'firebase/firestore'.
 *
 * Data model:  users/{uid}/loans/{loanId}      the terms
 *              payments = transactions with `loanId` (users/{uid}/expenses)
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
import { LOAN_DIRECTIONS, LOAN_TYPES, type Loan, type LoanDirection, type LoanInput, type LoanType } from './types';

function loansCollection(uid: string) {
  return collection(getDb(), 'users', uid, 'loans');
}

const text = (value: unknown, fallback = '') => (typeof value === 'string' ? value : fallback);
const numberOrNull = (value: unknown) => {
  const n = Number(value);
  return value === null || value === undefined || !Number.isFinite(n) ? null : n;
};

function toLoan(snapshot: QueryDocumentSnapshot<DocumentData>): Loan {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    direction: (LOAN_DIRECTIONS as readonly string[]).includes(String(data.direction))
      ? (data.direction as LoanDirection)
      : 'owed',
    type: (LOAN_TYPES as readonly string[]).includes(String(data.type)) ? (data.type as LoanType) : 'other',
    party: text(data.party),
    title: text(data.title, 'Loan'),
    principal: Number(data.principal ?? 0),
    interestRate: Number(data.interestRate ?? 0),
    emi: numberOrNull(data.emi),
    dueDay: numberOrNull(data.dueDay),
    startDate: text(data.startDate, '2000-01-01'),
    tenureMonths: numberOrNull(data.tenureMonths),
    accountId: typeof data.accountId === 'string' ? data.accountId : null,
    note: text(data.note),
    closed: data.closed === true,
    createdAt: text(data.createdAt),
    updatedAt: text(data.updatedAt),
  };
}

/** Live list (lesson 23); see expensesService.subscribeExpenses for the idea. */
export function subscribeLoans(
  uid: string,
  onData: (items: Loan[]) => void,
  onError: (error: unknown) => void,
): () => void {
  // No server `orderBy` (audit M3): see accountsService.subscribeAccounts; sorted in utils/order.ts.
  return onSnapshot(loansCollection(uid), (snapshot) => onData(sortByCreatedAt(snapshot.docs.map(toLoan))), onError);
}

export async function addLoan(uid: string, input: LoanInput): Promise<Loan> {
  const now = new Date().toISOString();
  const data = { ...input, createdAt: now, updatedAt: now };
  const ref = doc(loansCollection(uid));
  await queued(setDoc(ref, data));
  return { id: ref.id, ...data };
}

export interface LoanUpdate {
  id: string;
  changes: Partial<LoanInput>;
}

export interface LoanUpdateResult {
  id: string;
  changes: Partial<LoanInput> & { updatedAt: string };
}

export async function updateLoan(uid: string, { id, changes }: LoanUpdate): Promise<LoanUpdateResult> {
  const patch = { ...changes, updatedAt: new Date().toISOString() };
  await queued(updateDoc(doc(loansCollection(uid), id), patch));
  return { id, changes: patch };
}

/** Payments keep their loanId; they are history, and the detail screen simply disappears. */
export async function deleteLoan(uid: string, id: string): Promise<string> {
  await queued(deleteDoc(doc(loansCollection(uid), id)));
  return id;
}

/** Deletes every given loan in batches of 400 (Data tools; see services/firestoreBatch.ts). */
export async function deleteLoans(uid: string, ids: string[]): Promise<string[]> {
  await deleteInBatches(ids.map((id) => doc(loansCollection(uid), id)));
  return ids;
}
