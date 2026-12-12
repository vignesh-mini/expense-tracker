# 05 · Firebase setup (console walkthrough)

Files covered: `src/services/firebase.ts`, `src/services/firebaseErrors.ts`, `.env.example`, `firestore.rules`

By the end of this lesson the app signs in and stores expenses in the cloud. Budget 30 minutes.

## Why the Firebase *JS* SDK

There are two ways to use Firebase in React Native:

| | Firebase JS SDK (`firebase`) | React Native Firebase (`@react-native-firebase/*`) |
|---|---|---|
| Native code | None | Yes (wraps the iOS/Android SDKs) |
| Works in Expo Go | **Yes** | No, needs a development build |
| Performance | Good | Better (native networking, offline cache) |
| Services | Auth, Firestore, Storage, Functions, Realtime DB | Everything, including Analytics, Crashlytics, Dynamic Links |
| Setup | `npm install firebase` + a config object | Config plugin, `google-services.json`, `GoogleService-Info.plist` |

For learning and for most small apps the JS SDK is the right call. Expo requires `firebase@12` or newer; we are on 13.

## Step by step

### 1. Create a project

1. Go to <https://console.firebase.google.com> and click **Add project**.
2. Name it `expense-tracker-learning` (anything works).
3. Google Analytics: **disable** for now (one less thing).

### 2. Enable email/password sign-in

1. Left menu: **Build → Authentication → Get started**.
2. **Sign-in method** tab → **Email/Password** → toggle **Enable** → Save.

(Leave "Email link (passwordless)" off.)

### 3. Create the Firestore database

1. **Build → Firestore Database → Create database**.
2. Location: pick the region closest to your users (e.g. `asia-south1` for Mumbai). This cannot be changed later.
3. Security rules: choose **Start in production mode** (everything denied). We publish our own rules next.

### 4. Publish the security rules

1. In Firestore, open the **Rules** tab.
2. Replace the contents with the file `firestore.rules` from this repo:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/expenses/{expenseId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

3. Click **Publish**.

Line by line:

- `match /users/{userId}/expenses/{expenseId}`: these rules apply to every document in that path. The curly-brace parts are wildcards captured into variables.
- `request.auth != null`: the caller must be signed in.
- `request.auth.uid == userId`: the signed-in user's id must equal the `{userId}` segment of the path. User A literally cannot form a request that reads user B's expenses.
- Anything not matched by a rule is denied. There is no rule for `/users/{userId}` itself, so nobody can list all users.

Use the **Rules Playground** (button in the Rules tab) to simulate a `get` on `/users/abc/expenses/x` as an authenticated user with uid `abc` (allowed) and uid `xyz` (denied).

### 5. Register a web app and copy the config

1. Click the gear icon → **Project settings** → **General** tab.
2. Scroll to **Your apps** → click the **`</>`** (Web) icon.
3. Nickname: `Expense Tracker (Expo)`. Leave Firebase Hosting unchecked. **Register app**.
4. You will see:

```js
const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "expense-tracker-learning.firebaseapp.com",
  projectId: "expense-tracker-learning",
  storageBucket: "expense-tracker-learning.firebasestorage.app",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef"
};
```

Why a *web* app for a mobile app? Because the JS SDK **is** the web SDK. The "iOS" and "Android" app types in the console are for the native SDKs.

### 6. Fill in `.env`

```bash
cp .env.example .env
```

Map each value:

| firebaseConfig key | `.env` variable |
|---|---|
| apiKey | `EXPO_PUBLIC_FIREBASE_API_KEY` |
| authDomain | `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` |
| projectId | `EXPO_PUBLIC_FIREBASE_PROJECT_ID` |
| storageBucket | `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` |
| messagingSenderId | `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` |
| appId | `EXPO_PUBLIC_FIREBASE_APP_ID` |

No quotes needed. `.env` is git-ignored; never commit it.

### 7. Restart with a cleared cache

```bash
npm run start:clear
```

The setup screen disappears and the Login screen appears. Create an account, add an expense, then open **Firestore Database → Data** in the console: you will see `users / <your uid> / expenses / <auto id>`.

## How the code initialises Firebase

`src/services/firebase.ts` does three things that beginners' tutorials skip:

**Lazy initialisation.** Nothing runs at import time. `getFirebaseAuth()` and `getDb()` initialise on first call. This is why the app can start without a `.env` and show a helpful screen rather than `auth/invalid-api-key` in a red box.

**Fast Refresh guard.** `initializeApp()` twice throws `app/duplicate-app`, and `initializeAuth()` twice throws `auth/already-initialized`. During development Metro can re-evaluate modules, so we check `getApps().length` and reuse the existing instance.

**Explicit session persistence.**

```ts
auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
```

On the web, Firebase Auth saves the session in `localStorage` automatically. React Native has no `localStorage`; without this line you would be signed out on every app restart. `AsyncStorage` is a simple key-value store on the device. (The TypeScript augmentation in `src/types/` exists because the library's typings do not expose this function for the React Native build; the file comment explains the details.)

## Error handling in one place

`src/services/firebaseErrors.ts` maps codes like `auth/wrong-password` to sentences. Every thunk's `catch` goes through `toErrorMessage`, so screens only ever receive display-ready strings. When you add a new Firebase feature and see a new code in the logs, add it to the map.

## Costs

The free Spark plan is generous for a personal app (tens of thousands of document reads and writes per day, 1 GiB stored). Check the current limits on the Firebase pricing page. You will not hit them with this project.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Setup screen still shows after editing `.env` | Variables are inlined at bundle time | `npm run start:clear` |
| `auth/invalid-api-key` | Wrong/missing `EXPO_PUBLIC_FIREBASE_API_KEY` | Re-copy from console; restart with `--clear` |
| `auth/operation-not-allowed` | Email/Password provider not enabled | Step 2 |
| "You do not have permission" / `permission-denied` | Rules not published or wrong path | Step 4; check `users/{uid}/expenses` |
| `auth/already-initialized` or `app/duplicate-app` | Double init during Fast Refresh | Already guarded; fully reload the app (`r` in the terminal) |
| `auth/network-request-failed` on a real device | Phone cannot reach the internet, or a corporate proxy | Try mobile data |
| Signed out after restarting the app | Persistence not configured | Already done in `firebase.ts`; check AsyncStorage is installed |

## Cloud builds (EAS) need the variables too

`.env` is gitignored, so `eas build` never uploads it. Without the values, `EXPO_PUBLIC_*` is inlined as `undefined` and the installed app shows the "Firebase setup needed" screen, even though Expo Go worked.

Fix: store the six variables in EAS, once per environment (`development`, `preview`, `production`). `eas.json` maps each build profile to the environment of the same name. These values are not secrets, so `plaintext` visibility is fine:

```bash
eas env:create --name EXPO_PUBLIC_FIREBASE_API_KEY --value "<value>" --environment preview --visibility plaintext
```

Repeat for every variable in `.env.example`, then rebuild. The values are baked in at bundle time, so an already-installed APK cannot be fixed.
