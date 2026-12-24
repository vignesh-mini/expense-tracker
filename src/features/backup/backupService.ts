/**
 * Firestore side of restore (lesson 24). The only file in this feature that
 * imports from 'firebase/firestore'.
 *
 * Every record is written with setDoc BY ITS ID, so restoring the same file
 * twice changes nothing the second time, and a record that already exists is
 * overwritten rather than duplicated. Writes go in atomic batches of 400
 * (Firestore caps a batch at 500 operations), the same trick as the notes
 * importer and Data tools.
 *
 * This file is also the one place that spells out the whole data model:
 *   users/{uid}/expenses, accounts, recurring, loans, goals, holdings   one document per record
 *   users/{uid}/settings/budget, settings/categories           one document each
 */
import { arrayUnion, doc, writeBatch, type WriteBatch } from 'firebase/firestore';
import { getDb } from '@/services/firebase';
import type { CustomCategory } from '@/features/categories/types';
import { BACKUP_COLLECTIONS, type Backup, type BackupCollection } from './backup';

/** Firestore path segment for each backup list; only transactions keep their historical name. */
const COLLECTION_PATH: Record<BackupCollection, string> = {
  transactions: 'expenses',
  accounts: 'accounts',
  recurring: 'recurring',
  loans: 'loans',
  goals: 'goals',
  holdings: 'holdings',
  categories: 'settings', // handled separately: one document holding the list
};

export interface RestoreResult {
  /** documents written, the budget and categories documents included */
  written: number;
}

/**
 * `existingCategories` are the custom categories in the ledger right now. Categories live in ONE
 * document (an array), so writing the backup's array alone would silently drop any category
 * created after the backup was taken. They are merged by id instead: the file wins for an id it
 * has, everything else stays. That keeps the promise the screen makes: nothing is deleted.
 */
export async function restoreBackup(
  uid: string,
  backup: Backup,
  existingCategories: readonly CustomCategory[] = [],
): Promise<RestoreResult> {
  const db = getDb();
  const now = new Date().toISOString();
  const CHUNK = 400;
  let batch: WriteBatch = writeBatch(db);
  let inBatch = 0;
  let written = 0;

  const flushIfFull = async () => {
    if (inBatch < CHUNK) return;
    await batch.commit();
    batch = writeBatch(db);
    inBatch = 0;
  };

  for (const { key } of BACKUP_COLLECTIONS) {
    if (key === 'categories') continue;
    for (const record of backup.data[key] as unknown as ({ id: string } & Record<string, unknown>)[]) {
      const { id, createdAt, ...fields } = record;
      batch.set(doc(db, 'users', uid, COLLECTION_PATH[key], id), {
        ...fields,
        // Audit M3: a record without a creation time (an older or hand-edited backup) must still
        // sort with the others; "restored now" is the honest default.
        createdAt: typeof createdAt === 'string' && createdAt ? createdAt : now,
        updatedAt: now,
      });
      inBatch += 1;
      written += 1;
      await flushIfFull();
    }
  }

  const restoredIds = new Set(backup.data.categories.map((category) => category.id));
  const categories = [
    ...backup.data.categories,
    ...existingCategories.filter((category) => !restoredIds.has(category.id)),
  ];
  // merge: replaces `items` but keeps `hidden`; the backup's removed categories are ADDED to it
  // (arrayUnion), the same "restore merges, never deletes" rule as every other collection.
  const hidden = backup.data.hiddenCategories;
  batch.set(
    doc(db, 'users', uid, 'settings', 'categories'),
    { items: categories, ...(hidden.length > 0 ? { hidden: arrayUnion(...hidden) } : {}), updatedAt: now },
    { merge: true },
  );
  batch.set(doc(db, 'users', uid, 'settings', 'budget'), { ...backup.data.budget, updatedAt: now });
  written += 2;
  await batch.commit();

  return { written };
}
