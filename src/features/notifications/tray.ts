/**
 * The in-app tray's merge rule, PURE (audit L8). Tested in tray.test.ts.
 *
 * The tray is loaded from AsyncStorage AFTER the app starts, and a budget alert
 * or a recurring reminder can be raised before that read finishes. Replacing
 * the list on load silently dropped that early notification. Loading now
 * MERGES: items already in the store win over a stored copy with the same id,
 * the result is newest first, and the usual cap applies.
 */
import type { AppNotification } from './types';

/** Keep the tray short; nobody scrolls past the first hundred. */
export const MAX_NOTIFICATIONS = 100;

export function mergeNotifications(
  current: readonly AppNotification[],
  loaded: readonly AppNotification[],
  max = MAX_NOTIFICATIONS,
): AppNotification[] {
  const seen = new Set<string>();
  const merged: AppNotification[] = [];
  // `current` first, so an item marked read in this session keeps that state over its stored copy.
  for (const item of [...current, ...loaded]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
  }
  // ISO timestamps compare as strings; newest first, exactly as `notificationAdded` unshifts.
  return merged.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0)).slice(0, max);
}
