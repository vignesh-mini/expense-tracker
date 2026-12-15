/**
 * Firebase bootstrap.
 *
 * We use the Firebase *JS* SDK (the same one web apps use) because it runs in
 * Expo Go with zero native configuration. The alternative, @react-native-firebase,
 * is faster and supports more services but requires a custom native build.
 *
 * Two real-world details handled here:
 *
 * 1. LAZY initialisation. Nothing touches Firebase until a service actually
 *    needs it. That way the app can start with an empty `.env` and show the
 *    setup screen (NotConfiguredScreen, lesson 28) instead of a red crash box.
 *
 * 2. Fast Refresh safety. During development the module can be re-evaluated;
 *    calling initializeApp()/initializeAuth() twice throws, so we reuse the
 *    existing instance when one exists (getApps().length > 0).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, getReactNativePersistence, initializeAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

// EXPO_PUBLIC_* variables are replaced with their literal values at bundle time.
// They are not secrets: anyone can extract them from the app binary.
// Security comes from Firestore rules (see firestore.rules), not from hiding keys.
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);

let app: FirebaseApp | undefined;
let auth: Auth | undefined;
let db: Firestore | undefined;

function ensureInitialized(): void {
  if (app && auth && db) return;

  if (!isFirebaseConfigured) {
    throw new Error(
      'Firebase is not configured. Copy .env.example to .env, fill in the values, then run `npm run start:clear`.',
    );
  }

  if (getApps().length === 0) {
    app = initializeApp(firebaseConfig);
    // On the web, Firebase Auth persists sessions in localStorage automatically.
    // React Native has no localStorage, so we hand it AsyncStorage explicitly.
    // Without this, the user is logged out every time the app restarts.
    auth = initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } else {
    app = getApp();
    auth = getAuth(app);
  }

  db = getFirestore(app);
}

/** Firebase Auth instance (initialised on first use). */
export function getFirebaseAuth(): Auth {
  ensureInitialized();
  return auth as Auth;
}

/** Firestore instance (initialised on first use). */
export function getDb(): Firestore {
  ensureInitialized();
  return db as Firestore;
}
