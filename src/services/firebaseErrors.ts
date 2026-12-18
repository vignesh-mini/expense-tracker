import { FirebaseError } from 'firebase/app';

/**
 * Firebase throws errors with machine codes like "auth/wrong-password".
 * Users should never see those. This is the ONE place we translate codes into
 * human sentences; every thunk funnels its catch block through here.
 */
const FRIENDLY_MESSAGES: Record<string, string> = {
  // Auth
  'auth/invalid-email': 'That email address does not look right.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/user-not-found': 'No account found with that email.',
  'auth/wrong-password': 'Incorrect email or password.',
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/email-already-in-use': 'An account with that email already exists.',
  'auth/weak-password': 'Password must be at least 6 characters.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
  // Firestore
  'permission-denied':
    'You do not have permission to do that. If this ledger was shared with you, your access may have been removed; otherwise the Firestore rules need republishing.',
  unavailable: 'Firestore is unreachable right now. Check your connection.',
  'not-found': 'That record no longer exists.',
};

export function toErrorMessage(error: unknown): string {
  if (error instanceof FirebaseError) {
    return FRIENDLY_MESSAGES[error.code] ?? `Something went wrong (${error.code}).`;
  }
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Please try again.';
}
