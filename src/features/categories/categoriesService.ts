/**
 * Firestore access for custom categories. The only file in this feature that
 * imports from 'firebase/firestore'.
 *
 * Data model:  users/{uid}/settings/categories   ->  { items: CustomCategory[], hidden: string[] }
 *
 * `hidden` holds the ids (built-in OR custom) the user removed from the
 * pickers. Removing never deletes: old transactions keep their label and icon,
 * and a removed category can be restored with one tap.
 *
 * One document holding an ARRAY, not a sub-collection with one document per
 * category. Why: a user has a handful of categories, they are always needed
 * together, and the existing `settings` security rule already covers the path
 * (no console change needed). A sub-collection earns its keep when the list
 * is large or items are fetched individually; neither is true here.
 */
import { arrayRemove, arrayUnion, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { getDb } from '@/services/firebase';
import { queued } from '@/services/writes';
import { CATEGORY_COLOR_CHOICES, CATEGORY_ICON_CHOICES, type CustomCategory, type IoniconName } from './types';

function categoriesDoc(uid: string) {
  return doc(getDb(), 'users', uid, 'settings', 'categories');
}

const KNOWN_ICONS = new Set<string>(CATEGORY_ICON_CHOICES);

/** Defensive conversion: a malformed entry is dropped, an unknown icon falls back. */
function toCustomCategory(raw: unknown): CustomCategory | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const id = String(data.id ?? '');
  const name = String(data.name ?? '').trim();
  if (!id.startsWith('custom-') || !name) return null;

  const icon = KNOWN_ICONS.has(String(data.icon)) ? (data.icon as IoniconName) : CATEGORY_ICON_CHOICES[0];
  const color =
    typeof data.color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(data.color) ? data.color : CATEGORY_COLOR_CHOICES[0];
  return { id, name, icon, color, createdAt: String(data.createdAt ?? '') };
}

/** What one snapshot of the categories document carries. */
export interface CategoriesSnapshot {
  items: CustomCategory[];
  hidden: string[];
}

/** Live document (lesson 23): one callback per change to the single categories document. */
export function subscribeCustomCategories(
  uid: string,
  onData: (data: CategoriesSnapshot) => void,
  onError: (error: unknown) => void,
): () => void {
  return onSnapshot(
    categoriesDoc(uid),
    (snapshot) => {
      // A missing document is an empty list, not an error: `data()` is simply undefined.
      const data = snapshot.data();
      const items = (data?.items ?? []) as unknown[];
      const hidden = Array.isArray(data?.hidden) ? (data.hidden as unknown[]) : [];
      onData({
        items: items.map(toCustomCategory).filter((item): item is CustomCategory => item !== null),
        hidden: hidden.filter((id): id is string => typeof id === 'string' && id.length > 0),
      });
    },
    onError,
  );
}

/**
 * Appends ONE category (audit H8). The old version wrote the whole array back
 * from Redux state, so a phone whose list was still the disk cache erased
 * whatever another household member had added since. `arrayUnion` tells
 * Firestore "add this element": the server merges it into whatever the
 * document holds at that moment, and two devices appending at once both land.
 * `merge: true` lets the same call CREATE the document on first use, so there
 * is no "does it exist yet?" check to race against. (`arrayRemove` is the
 * counterpart when a delete is added; it matches the exact object.)
 */
export async function addCustomCategory(uid: string, category: CustomCategory): Promise<void> {
  await queued(
    setDoc(categoriesDoc(uid), { items: arrayUnion(category), updatedAt: new Date().toISOString() }, { merge: true }),
  );
}

/**
 * Removes a category from the pickers, or puts it back. Only the ONE id
 * travels (`arrayUnion` / `arrayRemove` on plain strings match exactly), so
 * two household members hiding different categories at once both land, the
 * same reasoning as `addCustomCategory` above.
 */
export async function setCategoryHidden(uid: string, id: string, hidden: boolean): Promise<void> {
  await queued(
    setDoc(
      categoriesDoc(uid),
      { hidden: hidden ? arrayUnion(id) : arrayRemove(id), updatedAt: new Date().toISOString() },
      { merge: true },
    ),
  );
}
