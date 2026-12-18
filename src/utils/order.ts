/**
 * Deterministic list order, PURE (audit M3). Tested in order.test.ts.
 *
 * The services used to ask Firestore for `orderBy('createdAt')`. That has a
 * trap: a document WITHOUT the field is left out of the query entirely, so a
 * record restored from a partial backup existed in the database and was never
 * shown. The subscriptions now fetch every document and sort here, the way the
 * transactions list already did in its selector.
 *
 * Firestore breaks ties on the document id, so the same tie-break keeps the
 * order users saw before, and two rows created in one batch (same timestamp)
 * never swap places between renders.
 */

/** Code-unit comparison: ISO timestamps and ids sort the same on every device and locale. */
export function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export interface Created {
  id: string;
  createdAt: string;
}

/** Oldest first, ties by id: what `orderBy('createdAt', 'asc')` gave, minus the missing-field trap. */
export function byCreatedAt<T extends Created>(a: T, b: T): number {
  return compareText(a.createdAt, b.createdAt) || compareText(a.id, b.id);
}

/** A sorted COPY; the snapshot's own array is never mutated. */
export function sortByCreatedAt<T extends Created>(items: readonly T[]): T[] {
  return [...items].sort(byCreatedAt);
}
