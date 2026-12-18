/**
 * Batched Firestore deletes (audit L1), shared by every feature service.
 *
 * A write batch is atomic and one round trip, but Firestore caps it at 500
 * operations and rejects the whole batch above that. Transactions already
 * chunked their Data-tools delete; accounts, rules, loans and goals each had
 * their own single-batch copy that would fail at 501 rows. One helper, one
 * limit, one place to learn it.
 */
import { writeBatch, type DocumentReference } from 'firebase/firestore';
import { getDb } from './firebase';
import { queued } from './writes';

/** Under the 500 cap with room for a bookkeeping write or two in the same batch. */
export const BATCH_LIMIT = 400;

export interface DeleteInBatchesOptions {
  /**
   * Wait for the SERVER's acknowledgement of every batch instead of `queued`'s short wait.
   * Account deletion (lesson 31) needs it: `deleteUser` revokes the token the moment it
   * resolves, so a batch still sitting in the outbox would be sent unauthenticated and
   * refused, leaving data behind under a uid nobody can sign in as again.
   */
  waitForServer?: boolean;
}

/** Deletes every reference in atomic batches of BATCH_LIMIT; each commit goes through `queued` (lesson 29) unless told to wait. */
export async function deleteInBatches(
  refs: readonly DocumentReference[],
  { waitForServer = false }: DeleteInBatchesOptions = {},
): Promise<void> {
  for (let start = 0; start < refs.length; start += BATCH_LIMIT) {
    const batch = writeBatch(getDb());
    for (const ref of refs.slice(start, start + BATCH_LIMIT)) batch.delete(ref);
    const commit = batch.commit();
    await (waitForServer ? commit : queued(commit));
  }
}
