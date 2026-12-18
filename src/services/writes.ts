/**
 * Offline-friendly writes (lesson 29).
 *
 * A Firestore write promise resolves only when the SERVER acknowledges it. The local cache, and
 * therefore every live list (lesson 23), already has the change the moment the write starts. On a
 * dead connection that used to leave the Save button spinning forever on an entry that was in fact
 * saved locally and queued for sync, and a second tap made a duplicate.
 *
 * `queued` waits for the acknowledgement only briefly:
 *   - acknowledged in time      -> resolves, exactly as before
 *   - rejected in time          -> rejects, so the form still shows "permission denied" and the like
 *   - no answer after `ms`      -> resolves: the write is queued and Firestore sends it when the
 *                                  connection returns (while the app stays open)
 *
 * A rejection that arrives AFTER the wait is swallowed here; Firestore rolls the local change back
 * and the live snapshot removes it from the list, so the screen never keeps showing a lie.
 */
export function queued(write: Promise<unknown>, ms = 2500): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    write.then(
      () => {
        clearTimeout(timer);
        resolve();
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error); // a no-op once the timer has already resolved the promise
      },
    );
  });
}
