/**
 * The auth SERVICE layer: the only file that knows Firebase Auth exists.
 *
 * Why a separate layer?
 *   - Screens and Redux stay free of Firebase imports, so swapping Firebase for
 *     your own API later means editing one file.
 *   - It converts Firebase objects into our plain `AuthUser` shape.
 *   - It is easy to mock in tests (`jest.mock('./authService')`).
 */
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { getFirebaseAuth } from '@/services/firebase';
import type { AuthUser, Credentials, SignUpInput } from './types';

/** Firebase User (class with methods) -> plain serializable object. */
export function toAuthUser(user: User): AuthUser {
  // metadata.creationTime is a date STRING like "Mon, 15 Dec 2026 10:00:00 GMT"; store ISO, which sorts and slices.
  const created = user.metadata.creationTime ? new Date(user.metadata.creationTime) : null;
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    createdAt: created && !Number.isNaN(created.getTime()) ? created.toISOString() : null,
  };
}

export async function signUp({ email, password, displayName }: SignUpInput): Promise<AuthUser> {
  const credential = await createUserWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
  // Firebase accounts have no name by default; store it on the profile.
  await updateProfile(credential.user, { displayName: displayName.trim() });
  return { ...toAuthUser(credential.user), displayName: displayName.trim() };
}

export async function signIn({ email, password }: Credentials): Promise<AuthUser> {
  const credential = await signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
  return toAuthUser(credential.user);
}

/**
 * Firebase emails a reset link. It resolves even for unknown addresses
 * (email-enumeration protection), so the UI must not promise the email exists.
 */
export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(getFirebaseAuth(), email.trim());
}

/**
 * Rename the signed-in user (Profile screen). updateProfile changes the Firebase
 * profile but does NOT fire onAuthStateChanged, so the caller gets the new
 * plain user back and the slice stores it.
 */
export async function updateDisplayName(name: string): Promise<AuthUser> {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new Error('Not signed in.');
  await updateProfile(user, { displayName: name.trim() });
  return { ...toAuthUser(user), displayName: name.trim() };
}

export async function signOutUser(): Promise<void> {
  await signOut(getFirebaseAuth());
}

/**
 * Firebase calls the listener immediately with the persisted session (or null)
 * and again whenever the user signs in or out. The returned function
 * unsubscribes; always call it on unmount to avoid leaks.
 */
export function subscribeToAuthChanges(listener: (user: AuthUser | null) => void): () => void {
  return onAuthStateChanged(getFirebaseAuth(), (user) => {
    listener(user ? toAuthUser(user) : null);
  });
}
