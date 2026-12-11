/**
 * Firestore access for expenses. Like authService, this is the ONLY file that
 * imports from 'firebase/firestore'.
 *
 * Data model:  users/{uid}/expenses/{expenseId}
 *
 * Why a sub-collection per user instead of one big "expenses" collection with
 * a userId field?
 *   - Security rules become trivial: "you may only touch /users/{yourUid}/**".
 *   - Queries never need a userId filter (no composite index headaches).
 *   - Deleting a user's data = deleting one sub-tree.
 */
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  updateDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { getDb } from '@/services/firebase';
import type { Expense, ExpenseCategory, ExpenseInput } from './types';

function expensesCollection(uid: string) {
  return collection(getDb(), 'users', uid, 'expenses');
}

/**
 * Firestore documents are untyped bags of fields. Converting them in one place
 * (with defensive defaults) means a half-written document from an old app
 * version cannot crash a screen.
 */
function toExpense(snapshot: QueryDocumentSnapshot<DocumentData>): Expense {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    title: String(data.title ?? ''),
    amount: Number(data.amount ?? 0),
    category: (data.category ?? 'other') as ExpenseCategory,
    date: String(data.date ?? ''),
    note: String(data.note ?? ''),
    createdAt: String(data.createdAt ?? ''),
    updatedAt: String(data.updatedAt ?? ''),
  };
}

export async function fetchExpenses(uid: string): Promise<Expense[]> {
  // orderBy on a single field uses Firestore's automatic index, no setup needed.
  const snapshot = await getDocs(query(expensesCollection(uid), orderBy('date', 'desc')));
  return snapshot.docs.map(toExpense);
}

export async function addExpense(uid: string, input: ExpenseInput): Promise<Expense> {
  const now = new Date().toISOString();
  const data = { ...input, createdAt: now, updatedAt: now };
  // addDoc generates the document id for us.
  const ref = await addDoc(expensesCollection(uid), data);
  return { id: ref.id, ...data };
}

export interface ExpenseUpdate {
  id: string;
  changes: Partial<ExpenseInput>;
}

export interface ExpenseUpdateResult {
  id: string;
  changes: Partial<ExpenseInput> & { updatedAt: string };
}

export async function updateExpense(uid: string, { id, changes }: ExpenseUpdate): Promise<ExpenseUpdateResult> {
  const patch = { ...changes, updatedAt: new Date().toISOString() };
  // updateDoc merges fields; it fails if the document does not exist.
  await updateDoc(doc(expensesCollection(uid), id), patch);
  return { id, changes: patch };
}

export async function deleteExpense(uid: string, id: string): Promise<string> {
  await deleteDoc(doc(expensesCollection(uid), id));
  return id;
}
