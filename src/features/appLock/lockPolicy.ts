/**
 * WHEN the app locks (lesson 36). Pure, so the rule is tested without a phone.
 *
 * Locking the instant the app leaves the screen sounds safest, but the app
 * leaves the screen on its own all the time: the photo picker, the share
 * sheet, the backup file picker and the phone's own PIN screen all put it in
 * the background for a moment. Locking on every one of those would ask for a
 * fingerprint right after the user chose a photo. So there is a short grace
 * period: away for LESS than LOCK_AFTER_MS and the app opens as it was; away
 * longer, it asks.
 *
 * Only 'background' counts as leaving. iOS reports 'inactive' while the Face ID
 * sheet or the notification shade is over the app; treating that as leaving
 * would lock the app because the user was unlocking it.
 */
export const LOCK_AFTER_MS = 30_000;

export interface ReturnCheck {
  /** App lock is switched on in Settings */
  enabled: boolean;
  /** when the app went to the background (ms since epoch), or null if it never did */
  backgroundedAt: number | null;
  now: number;
}

/** Called when the app becomes active again: should the lock screen cover it? */
export function shouldLockOnReturn({ enabled, backgroundedAt, now }: ReturnCheck): boolean {
  if (!enabled || backgroundedAt === null) return false;
  return now - backgroundedAt >= LOCK_AFTER_MS;
}
