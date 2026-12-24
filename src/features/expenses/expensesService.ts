/**
 * Firestore access for transactions (expenses, income, transfers). Like
 * authService, this is the ONLY file that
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
import { TAX_SECTIONS, type TaxSection } from '@/features/tax/tax';
import { getDb } from '@/services/firebase';
import { deleteInBatches } from '@/services/firestoreBatch';
import { queued } from '@/services/writes';
import {
  TRANSACTION_KINDS,
  type ExpenseCategory,
  type SplitShare,
  type Transaction,
  type TransactionInput,
  type TransactionKind,
} from './types';

function expensesCollection(uid: string) {
  return collection(getDb(), 'users', uid, 'expenses');
}

/**
 * Firestore documents are untyped bags of fields. Converting them in one place
 * (with defensive defaults) means a half-written document from an old app
 * version cannot crash a screen.
 */
/** Older documents predate `kind` and accounts (lesson 15); the defaults make them plain untracked expenses. */
function toKind(value: unknown): TransactionKind {
  return (TRANSACTION_KINDS as readonly string[]).includes(String(value)) ? (value as TransactionKind) : 'expense';
}

/** Lesson 38: keep only well-formed shares; anything else reads as "not split". */
function toSplit(value: unknown): SplitShare[] | null {
  if (!Array.isArray(value)) return null;
  const shares = value
    .filter((share): share is { name: string; amount: unknown } => typeof share?.name === 'string')
    .map((share) => ({ name: share.name, amount: Number(share.amount) }))
    .filter((share) => share.name.trim() && share.amount > 0);
  return shares.length > 0 ? shares : null;
}

/** Lesson 49: a list of non-empty strings, or null; anything else in the document is ignored. */
function toTags(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const tags = value.filter((tag): tag is string => typeof tag === 'string' && tag.trim() !== '');
  return tags.length > 0 ? tags : null;
}

function toTransaction(snapshot: QueryDocumentSnapshot<DocumentData>): Transaction {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    kind: toKind(data.kind),
    accountId: typeof data.accountId === 'string' ? data.accountId : null,
    toAccountId: typeof data.toAccountId === 'string' ? data.toAccountId : null,
    recurringId: typeof data.recurringId === 'string' ? data.recurringId : null,
    loanId: typeof data.loanId === 'string' ? data.loanId : null,
    goalId: typeof data.goalId === 'string' ? data.goalId : null,
    split: toSplit(data.split),
    settledWith: typeof data.settledWith === 'string' && data.settledWith.trim() ? data.settledWith : null,
    smsRef: typeof data.smsRef === 'string' && data.smsRef ? data.smsRef : null,
    smsPayee: typeof data.smsPayee === 'string' && data.smsPayee ? data.smsPayee : null,
    taxSection: (TAX_SECTIONS as readonly string[]).includes(data.taxSection) ? (data.taxSection as TaxSection) : null,
    tags: toTags(data.tags),
    // Lesson 52: positive numbers or nothing; a vehicle name or nothing.
    odometer: typeof data.odometer === 'number' && data.odometer > 0 ? data.odometer : null,
    litres: typeof data.litres === 'number' && data.litres > 0 ? data.litres : null,
    vehicle: typeof data.vehicle === 'string' && data.vehicle.trim() ? data.vehicle : null,
    holdingId: typeof data.holdingId === 'string' && data.holdingId ? data.holdingId : null,
    title: String(data.title ?? ''),
    amount: Number(data.amount ?? 0),
    category: (data.category ?? 'other') as ExpenseCategory,
    date: String(data.date ?? ''),
    note: String(data.note ?? ''),
    createdAt: String(data.createdAt ?? ''),
    updatedAt: String(data.updatedAt ?? ''),
  };
}

export type Unsubscribe = () => void;

/**
 * Live list (lesson 23). `onSnapshot` calls `onData` now with the current
 * documents and again after EVERY change, from this device or another one.
 * A local write shows up at once (latency compensation) and is confirmed by
 * a second snapshot once the server has it. The returned function stops
 * listening; useLiveData calls it on unmount and on sign-out.
 */
/** One snapshot of the transactions: the rows, plus the ids the server has not confirmed yet. */
export interface ExpensesSnapshot {
  items: Transaction[];
  pendingIds: string[];
}

export function subscribeExpenses(
  uid: string,
  onData: (data: ExpensesSnapshot) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  // No server `orderBy` (audit M3): a query ordered by a field silently drops documents that lack
  // it. `selectAllTransactions` already sorts (date, createdAt, id), so the server's order was
  // never what the screen showed anyway.
  //
  // Audit H5, the badge: `includeMetadataChanges` asks for a callback when only a document's
  // METADATA changes, which is exactly the moment the server acknowledges a write
  // (`hasPendingWrites` flips from true to false while the data stays the same). Without it the
  // "not synced" mark would never clear. Each pending row carries that flag on its own snapshot.
  return onSnapshot(
    expensesCollection(uid),
    { includeMetadataChanges: true },
    (snapshot) =>
      onData({
        items: snapshot.docs.map(toTransaction),
        pendingIds: snapshot.docs.filter((item) => item.metadata.hasPendingWrites).map((item) => item.id),
      }),
    onError,
  );
}

export async function addExpense(uid: string, input: TransactionInput): Promise<Transaction> {
  const now = new Date().toISOString();
  const data = { ...input, createdAt: now, updatedAt: now };
  // doc() with no id makes the id locally, so nothing has to wait for the server (see services/writes.ts).
  const ref = doc(expensesCollection(uid));
  await queued(setDoc(ref, data));
  return { id: ref.id, ...data };
}

/**
 * Bulk add-or-replace for the notes importer. A Firestore BATCH is atomic:
 * either every operation in it lands or none does, and it costs one round trip
 * instead of one per expense. Batches are capped at 500 operations, so large
 * imports are split. `doc(collection)` with no path generates an id without
 * writing, which is how the new rows get ids before the batch is committed.
 */
export interface ImportResult {
  added: Transaction[];
  updated: ExpenseUpdateResult[];
}

export async function upsertExpenses(
  uid: string,
  // An add may carry its own id (recurring rules, lesson 25); otherwise Firestore picks one.
  plan: { adds: (TransactionInput & { id?: string })[]; updates: ExpenseUpdate[] },
): Promise<ImportResult> {
  const now = new Date().toISOString();
  const result: ImportResult = { added: [], updated: [] };

  type Operation =
    { kind: 'add'; input: TransactionInput & { id?: string } } | { kind: 'update'; update: ExpenseUpdate };
  const operations: Operation[] = [
    ...plan.adds.map((input): Operation => ({ kind: 'add', input })),
    ...plan.updates.map((update): Operation => ({ kind: 'update', update })),
  ];

  const CHUNK = 400;
  for (let start = 0; start < operations.length; start += CHUNK) {
    const batch = writeBatch(getDb());
    for (const operation of operations.slice(start, start + CHUNK)) {
      if (operation.kind === 'add') {
        const { id: fixedId, ...input } = operation.input;
        const ref = fixedId ? doc(expensesCollection(uid), fixedId) : doc(expensesCollection(uid));
        const data = { ...input, createdAt: now, updatedAt: now };
        batch.set(ref, data);
        result.added.push({ id: ref.id, ...data });
      } else {
        const patch = { ...operation.update.changes, updatedAt: now };
        batch.update(doc(expensesCollection(uid), operation.update.id), patch);
        result.updated.push({ id: operation.update.id, changes: patch });
      }
    }
    await queued(batch.commit());
  }
  return result;
}

export interface ExpenseUpdate {
  id: string;
  changes: Partial<TransactionInput>;
}

export interface ExpenseUpdateResult {
  id: string;
  changes: Partial<TransactionInput> & { updatedAt: string };
}

export async function updateExpense(uid: string, { id, changes }: ExpenseUpdate): Promise<ExpenseUpdateResult> {
  const patch = { ...changes, updatedAt: new Date().toISOString() };
  // updateDoc merges fields; it fails if the document does not exist.
  await queued(updateDoc(doc(expensesCollection(uid), id), patch));
  return { id, changes: patch };
}

export async function deleteExpense(uid: string, id: string): Promise<string> {
  await queued(deleteDoc(doc(expensesCollection(uid), id)));
  return id;
}

/** Deletes many documents in atomic batches of 400 (Data tools, lesson 20; shared helper since audit L1). */
export async function deleteExpenses(uid: string, ids: string[]): Promise<string[]> {
  await deleteInBatches(ids.map((id) => doc(expensesCollection(uid), id)));
  return ids;
}
