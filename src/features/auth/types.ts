/**
 * Only SERIALIZABLE data goes into Redux: strings, numbers, booleans, plain
 * objects and arrays. The Firebase `User` object has methods, timestamps and
 * internal state, so we copy just the fields we need into this plain shape.
 */
export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  /** Firebase has confirmed the address (lesson 30): needed before anyone can invite you to a household */
  emailVerified: boolean;
  /** when the account was created, as an ISO string (Profile's "Member since"); null if Firebase did not say */
  createdAt: string | null;
}

/**
 * A three-state union instead of a boolean `isLoggedIn`:
 *   'checking'  -> app just launched, Firebase has not told us yet
 *   'signedOut' -> show Login / Sign-up screens
 *   'signedIn'  -> show the main app
 * A boolean cannot represent "we do not know yet", and that gap causes the
 * classic "login screen flashes for a second on launch" bug.
 */
export type AuthStatus = 'checking' | 'signedOut' | 'signedIn';

export interface Credentials {
  email: string;
  password: string;
}

export interface SignUpInput extends Credentials {
  displayName: string;
}
