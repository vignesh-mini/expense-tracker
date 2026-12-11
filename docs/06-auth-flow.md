# 06 · The authentication flow

Files covered: `src/features/auth/*`, `src/navigation/RootNavigator.tsx`, `src/components/LoadingScreen.tsx`

## The pieces

| Piece | File | Job |
|---|---|---|
| Service | `authService.ts` | Call Firebase; convert `User` → `AuthUser`; expose `subscribeToAuthChanges` |
| Slice | `authSlice.ts` | Hold `user`, `status`, `loading`, `error`; thunks for sign-in/up/out |
| Listener hook | `useAuthListener.ts` | Push Firebase session events into the slice |
| Navigator | `RootNavigator.tsx` | Render Login/SignUp **or** the app, based on `status` |
| Screens | `LoginScreen.tsx`, `SignUpScreen.tsx` | Forms with local validation; dispatch thunks |

## Sequence 1: cold start with a saved session

```
App mounts
  └─ RootNavigator mounts
       ├─ useAuthListener(): onAuthStateChanged(auth, cb)        status = 'checking'
       │                                                          → <LoadingScreen/>
       └─ Firebase reads AsyncStorage, finds a token, validates it
            └─ cb(user) → dispatch(userChanged(user))             status = 'signedIn'
                                                                  → <Tabs/>
```

Had we used a boolean `isLoggedIn = false` as the initial value, the user would see the Login screen for a few hundred milliseconds before being yanked into the app. The `'checking'` state exists purely to avoid that flash. It is a tiny detail that separates polished apps from amateur ones.

## Sequence 2: sign in

```
LoginScreen: validate() passes
  └─ dispatch(signIn({ email, password }))
       ├─ auth/signIn/pending            loading = true, error = null   (button shows spinner)
       ├─ authService.signIn → Firebase
       │     ├─ success: Firebase fires onAuthStateChanged(user)
       │     │     └─ dispatch(userChanged(user))     status = 'signedIn'  → navigator switches
       │     │   then the thunk resolves
       │     │     └─ auth/signIn/fulfilled           loading = false, user = payload
       │     └─ failure (wrong password)
       │           └─ auth/signIn/rejected { payload: 'Incorrect email or password.' }
       │                                              loading = false, error = payload
       └─ LoginScreen shows `error` under the fields
```

Note that **the screen never navigates**. It dispatches and forgets. The navigator reacts to state. This "navigation follows state" pattern is what makes the flow impossible to get out of sync: there is no code path that shows the app while signed out.

### Two sources set `user`; why?

The Firebase listener is the **source of truth**: it is the only thing that knows about session restore, token expiry, or sign-out from another tab/device. The thunks *also* set `user` on fulfilment for one practical reason: during sign-up, `onAuthStateChanged` fires **before** `updateProfile` finishes, so the listener delivers a user with `displayName: null`. The `signUp.fulfilled` payload carries the correct name and overwrites it. Either path leaves the store consistent.

## Sequence 3: sign out

```
SettingsScreen: dispatch(signOutUser())
  ├─ auth/signOut/pending
  ├─ Firebase clears AsyncStorage and fires onAuthStateChanged(null)
  │     └─ dispatch(userChanged(null))
  │           ├─ authSlice:     status = 'signedOut'  → navigator renders Login
  │           └─ expensesSlice: returns initialState  → cached expenses wiped
  └─ auth/signOut/fulfilled
```

The expenses slice listening to `userChanged` is the cross-slice reaction from lesson 04. Without it, signing out and signing in as another user on the same phone would briefly show the first user's expenses.

## Where form state lives

`LoginScreen` holds `email`, `password` and `errors` in `useState`. They are typed, validated, and thrown away when the screen unmounts. Putting keystrokes in Redux would mean a dispatch per character and global state nobody else needs.

The split is:

- **Local**: input values, field-level validation errors
- **Redux**: request lifecycle (`loading`), server errors (`error`), the result (`user`)

## Validation strategy

1. **Client-side** (instant, friendly): required fields, email shape, password length ≥ 6 (Firebase's minimum), confirm matches.
2. **Server-side** (authoritative): Firebase rejects duplicates, weak passwords, disabled accounts. Those come back as codes and are translated by `toErrorMessage`.

Never rely on client validation alone; it is UX, not security.

## Security notes you will need in real projects

- Firebase manages the ID token and refresh token for you, including silent refresh every hour. You never store a password.
- If you later talk to **your own** backend, send `await user.getIdToken()` as a Bearer header and verify it server-side with the Firebase Admin SDK.
- For tokens you manage yourself, use `expo-secure-store` (Keychain / Keystore), not AsyncStorage, which is unencrypted.
- `authDomain` and `apiKey` in `.env` are public identifiers. The real protection is Auth + Firestore rules.

## Self-test

1. What would break if `initialState.status` were `'signedOut'` instead of `'checking'`?
2. Why does `useAuthListener` return the unsubscribe function from `useEffect`?
3. Trace what happens in both slices when a user signs out. Which files are involved?
4. Where would you add "Forgot password"? (Hint: `sendPasswordResetEmail` in the service, a thunk in the slice, a link in the screen.)

## Added later: a richer login

- **The look** (`features/auth/components/`): `AuthBackground` is the designer's painted background (charcoal, slate and cool-blue sweeps) as one `<Image resizeMode="cover">` behind everything; when the art is the point, ship the art rather than fake it with gradient stops. `AuthHeader` is the logo tile, the designed wordmark (a transparent PNG) and the tagline; `AuthCard` is the slightly translucent glass card with the title, subtitle and gradient accent bar, plus `DividerLink` and the decorative `PagerDots`. Inputs are label-less with a `leftIcon` (a new `TextField` prop) and the placeholder doing the talking; `Button` gained an `icon` prop for the arrow; `Checkbox` is a new component because React Native core has none.
- **Show/hide password** (`components/PasswordField.tsx`): a `TextField` whose new `rightAccessory` slot holds the eye icon; the visibility flag is local state because nothing else cares about it.
- **Remember me** (`features/auth/rememberMe.ts`): Firebase already persists the session, so the flag records the user's *choice*. When it is off, `useAuthListener` signs the restored session out on the next cold start *before* subscribing to auth changes, so the app never flashes open and then closes. When it is on, the email is stored too and pre-filled next time. Default is on, which is the behaviour the app had before.
- **Forgot password** (`requestPasswordReset` thunk → `sendPasswordReset` in the service): Firebase emails a reset link. With email-enumeration protection it answers the same for unknown addresses, so the alert says "if an account exists" rather than confirming one does. A thunk with no reducer cases is fine: the screen awaits `.unwrap()` and shows an alert; nothing about it belongs in state.
