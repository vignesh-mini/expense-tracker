/**
 * Firestore access for custom categories. The only file in this feature that
 * imports from 'firebase/firestore'.
 *
 * Data model:  users/{uid}/settings/categories   ->  { items: CustomCategory[] }
 *
 * One document holding an ARRAY, not a sub-collection with one document per
 * category. Why: a user has a handful of categories, they are always needed
 * together, and the existing `settings` security rule already covers the path
 * (no console change needed). A sub-collection earns its keep when the list
 * is large or items are fetched individually; neither is true here.
 */
import { arrayUnion, doc, onSnapshot, setDoc } from 'firebase/firestore';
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

/** Live document (lesson 23): one callback per change to the single categories document. */
export function subscribeCustomCategories(
  uid: string,
  onData: (items: CustomCategory[]) => void,
  onError: (error: unknown) => void,
): () => void {
  return onSnapshot(
    categoriesDoc(uid),
    (snapshot) => {
      // A missing document is an empty list, not an error: `data()` is simply undefined.
      const items = (snapshot.data()?.items ?? []) as unknown[];
      onData(items.map(toCustomCategory).filter((item): item is CustomCategory => item !== null));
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
