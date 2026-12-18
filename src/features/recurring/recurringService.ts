/**
 * Firestore access for recurring rules. The only file in this feature that
 * imports from 'firebase/firestore'.
 *
 * Data model:  users/{uid}/recurring/{ruleId}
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
import { TRANSACTION_KINDS, type ExpenseCategory, type TransactionKind } from '@/features/expenses/types';
import { getDb } from '@/services/firebase';
import { deleteInBatches } from '@/services/firestoreBatch';
import { queued } from '@/services/writes';
import { sortByCreatedAt } from '@/utils/order';
import { RECURRENCE_FREQUENCIES, type RecurrenceFrequency, type RecurringInput, type RecurringRule } from './types';

function recurringCollection(uid: string) {
  return collection(getDb(), 'users', uid, 'recurring');
}

const text = (value: unknown, fallback = '') => (typeof value === 'string' ? value : fallback);
const dateOrNull = (value: unknown) => (typeof value === 'string' && value.length === 10 ? value : null);

function toRule(snapshot: QueryDocumentSnapshot<DocumentData>): RecurringRule {
  const data = snapshot.data();
  const kind = (TRANSACTION_KINDS as readonly string[]).includes(String(data.kind))
    ? (data.kind as TransactionKind)
    : 'expense';
  const frequency = (RECURRENCE_FREQUENCIES as readonly string[]).includes(String(data.frequency))
    ? (data.frequency as RecurrenceFrequency)
    : 'monthly';
  return {
    id: snapshot.id,
    kind,
    title: text(data.title),
    amount: Number(data.amount ?? 0),
    category: text(data.category, 'other') as ExpenseCategory,
    note: text(data.note),
    accountId: typeof data.accountId === 'string' ? data.accountId : null,
    toAccountId: typeof data.toAccountId === 'string' ? data.toAccountId : null,
    frequency,
    startDate: dateOrNull(data.startDate) ?? '2000-01-01',
    endDate: dateOrNull(data.endDate),
    remindDaysBefore: Number.isFinite(Number(data.remindDaysBefore)) ? Number(data.remindDaysBefore) : 1,
    paused: data.paused === true,
    mode: data.mode === 'manual' ? 'manual' : 'auto', // older rules have no mode: automatic
    loanId: typeof data.loanId === 'string' ? data.loanId : null,
    goalId: typeof data.goalId === 'string' ? data.goalId : null,
    lastGeneratedDate: dateOrNull(data.lastGeneratedDate),
    lastReminderDate: dateOrNull(data.lastReminderDate),
    createdAt: text(data.createdAt),
    updatedAt: text(data.updatedAt),
  };
}

/** Live list (lesson 23); see expensesService.subscribeExpenses for the idea. */
export function subscribeRules(
  uid: string,
  onData: (items: RecurringRule[]) => void,
  onError: (error: unknown) => void,
): () => void {
  // No server `orderBy` (audit M3): see accountsService.subscribeAccounts; sorted in utils/order.ts.
  return onSnapshot(
    recurringCollection(uid),
    (snapshot) => onData(sortByCreatedAt(snapshot.docs.map(toRule))),
    onError,
  );
}

export async function addRule(uid: string, input: RecurringInput): Promise<RecurringRule> {
  const now = new Date().toISOString();
  const data = { ...input, lastGeneratedDate: null, lastReminderDate: null, createdAt: now, updatedAt: now };
  const ref = doc(recurringCollection(uid));
  await queued(setDoc(ref, data));
  return { id: ref.id, ...data };
}

export interface RuleUpdate {
  id: string;
  changes: Partial<Omit<RecurringRule, 'id' | 'createdAt'>>;
}

export interface RuleUpdateResult {
  id: string;
  changes: RuleUpdate['changes'] & { updatedAt: string };
}

export async function updateRule(uid: string, { id, changes }: RuleUpdate): Promise<RuleUpdateResult> {
  const patch = { ...changes, updatedAt: new Date().toISOString() };
  await queued(updateDoc(doc(recurringCollection(uid), id), patch));
  return { id, changes: patch };
}

/** Bookkeeping after processing: several rules advance in one atomic batch. */
export async function updateRules(uid: string, updates: RuleUpdate[]): Promise<RuleUpdateResult[]> {
  if (updates.length === 0) return [];
  const now = new Date().toISOString();
  const batch = writeBatch(getDb());
  const results: RuleUpdateResult[] = [];
  for (const { id, changes } of updates) {
    const patch = { ...changes, updatedAt: now };
    batch.update(doc(recurringCollection(uid), id), patch);
    results.push({ id, changes: patch });
  }
  await queued(batch.commit());
  return results;
}

/** Deleting a rule keeps the transactions it already created; they are real history. */
export async function deleteRule(uid: string, id: string): Promise<string> {
  await queued(deleteDoc(doc(recurringCollection(uid), id)));
  return id;
}

/** Deletes every given rule in batches of 400 (Data tools; see services/firestoreBatch.ts). */
export async function deleteRules(uid: string, ids: string[]): Promise<string[]> {
  await deleteInBatches(ids.map((id) => doc(recurringCollection(uid), id)));
  return ids;
}
