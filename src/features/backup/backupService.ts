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
 *   users/{uid}/expenses, accounts, recurring, loans, goals   one document per record
 *   users/{uid}/settings/budget, settings/categories           one document each
 */
import { doc, writeBatch, type WriteBatch } from 'firebase/firestore';
import { getDb } from '@/services/firebase';
import { BACKUP_COLLECTIONS, type Backup, type BackupCollection } from './backup';

/** Firestore path segment for each backup list; only transactions keep their historical name. */
const COLLECTION_PATH: Record<BackupCollection, string> = {
  transactions: 'expenses',
  accounts: 'accounts',
  recurring: 'recurring',
  loans: 'loans',
  goals: 'goals',
  categories: 'settings', // handled separately: one document holding the list
};

export interface RestoreResult {
  /** documents written, the budget and categories documents included */
  written: number;
}

export async function restoreBackup(uid: string, backup: Backup): Promise<RestoreResult> {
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
      const { id, ...fields } = record;
      batch.set(doc(db, 'users', uid, COLLECTION_PATH[key], id), { ...fields, updatedAt: now });
      inBatch += 1;
      written += 1;
      await flushIfFull();
    }
  }

  batch.set(doc(db, 'users', uid, 'settings', 'categories'), { items: backup.data.categories, updatedAt: now });
  batch.set(doc(db, 'users', uid, 'settings', 'budget'), { ...backup.data.budget, updatedAt: now });
  written += 2;
  await batch.commit();

  return { written };
}
