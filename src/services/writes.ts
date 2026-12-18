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
 * A rejection that arrives AFTER the wait cannot reach the form any more (its promise has already
 * resolved). Firestore rolls the local change back and the live snapshot removes it from the list,
 * so the screen never keeps showing a lie, but until audit L3 the user got no word of it. Now the
 * late rejection goes to a HANDLER the store installs at start-up (see app/store.ts), which raises an
 * in-app notification. The handler is injected rather than imported: this file must stay free of
 * the store, because every service that the store's slices import depends on it.
 */
export type LateWriteHandler = (error: unknown) => void;

let lateWriteHandler: LateWriteHandler | null = null;

/** Installs (or, with null, removes) the function told about a write that failed after `queued` gave up waiting. */
export function setLateWriteHandler(handler: LateWriteHandler | null): void {
  lateWriteHandler = handler;
}

export function queued(write: Promise<unknown>, ms = 2500): Promise<void> {
  return new Promise((resolve, reject) => {
    // `settled` remembers whether the caller already has an answer; a promise cannot be asked.
    let settled = false;
    const timer = setTimeout(() => {
      settled = true;
      resolve();
    }, ms);
    write.then(
      () => {
        clearTimeout(timer);
        settled = true;
        resolve(); // a no-op after the timer, and nothing to report: the write landed
      },
      (error: unknown) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(error);
          return;
        }
        // Too late for the form; tell whoever is listening (never let a handler bug surface here).
        try {
          lateWriteHandler?.(error);
        } catch {
          // nothing sensible to do: the write is already lost and reported as best we could
        }
      },
    );
  });
}
