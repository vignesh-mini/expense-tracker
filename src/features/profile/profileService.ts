/**
 * Firestore access for the profile photo (lesson 27). The only file in this
 * feature that imports from 'firebase/firestore'.
 *
 * Data model:  users/{uid}/settings/profile   { photo: "<base64 JPEG>" | null, updatedAt }
 *
 * Why Firestore and not Firebase Storage? Storage is a separate product to
 * enable (and new projects need the paid plan for it). A profile picture
 * shrunk to 256 x 256 JPEG is about 15-30 KB, far below Firestore's 1 MB
 * document limit, so it fits in a document, syncs to every device and is
 * covered by the existing `settings/{docId}` security rule. The rule of thumb:
 * small, few, per-user images can live in a document; anything bigger or
 * numerous belongs in Storage.
 */
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { getDb } from '@/services/firebase';

function profileDoc(uid: string) {
  return doc(getDb(), 'users', uid, 'settings', 'profile');
}

/** Live document (lesson 23): a missing document, or a missing photo, reads as null. */
export function subscribeProfilePhoto(
  uid: string,
  onData: (photo: string | null) => void,
  onError: (error: unknown) => void,
): () => void {
  return onSnapshot(
    profileDoc(uid),
    (snapshot) => {
      const photo = snapshot.data()?.photo;
      onData(typeof photo === 'string' && photo.length > 0 ? photo : null);
    },
    onError,
  );
}

/** `photo` is base64 JPEG data without the "data:" prefix, or null to remove it. */
export async function saveProfilePhoto(uid: string, photo: string | null): Promise<void> {
  // merge: other profile fields added later survive a photo change.
  await setDoc(profileDoc(uid), { photo, updatedAt: new Date().toISOString() }, { merge: true });
}
