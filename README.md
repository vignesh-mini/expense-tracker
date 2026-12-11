# Expense Tracker

A learning project that builds a real, working expense tracker from scratch with:

| Layer | Choice | Why |
|---|---|---|
| App framework | **Expo SDK 58** (React Native 0.88) | Runs in Expo Go on your phone in seconds, no Xcode/Android Studio needed |
| Language | **TypeScript** (strict) | Catches whole classes of bugs before the app even starts |
| State | **Redux Toolkit 2** + React Redux | Predictable shared state, async thunks, memoized selectors |
| Backend | **Firebase JS SDK** (Auth + Firestore) | Email/password sign-in and a per-user cloud database with zero server code |
| Navigation | **React Navigation 7** (native stack + bottom tabs) | Explicit, typed navigation; the same library your work app uses |

## Run it

```bash
npm install
cp .env.example .env        # then fill in your Firebase values (see docs/05-firebase-setup.md)
npm run start:clear         # scan the QR code with Expo Go
```

Until `.env` is filled in, the app boots to a "Firebase setup needed" screen that tells you what to do.

Useful scripts:

```bash
npm run typecheck   # TypeScript, zero errors expected
npm run doctor      # expo-doctor dependency/config checks
```

## Learn it

The `docs/` folder is a course. Read it in order; each lesson points at the exact files it explains.

1. [Start here](docs/00-start-here.md): the big picture and how data flows through the app
2. [Project setup](docs/01-project-setup.md): Expo, the files in the root, env variables
3. [TypeScript essentials](docs/02-typescript-essentials.md): every TS feature the app uses, with the real lines
4. [Folder structure](docs/03-folder-structure.md): feature-based layout and the dependency rules
5. [Redux Toolkit](docs/04-redux-toolkit.md): store, slices, thunks, selectors, typed hooks
6. [Firebase setup](docs/05-firebase-setup.md): console walkthrough, security rules, troubleshooting
7. [Auth flow](docs/06-auth-flow.md): session persistence, listener, protected navigation
8. [Expenses CRUD](docs/07-expenses-crud.md): Firestore data model, service layer, cached list updates
9. [Navigation](docs/08-navigation.md): typed stacks and tabs, modals, auth switching
10. [Exercises](docs/09-exercises.md): graded practice tasks to extend the app yourself

## Project map

```
App.tsx                         providers only
src/
  app/        store.ts, hooks.ts          Redux wiring
  components/ Button, TextField, Screen…  shared, "dumb" UI
  features/
    auth/      types, authService, authSlice, useAuthListener, screens/
    expenses/  types, categories, expensesService, expensesSlice, selectors, screens/, components/
    settings/  screens/
  navigation/ types.ts, AppTabs.tsx, RootNavigator.tsx
  services/   firebase.ts (lazy init), firebaseErrors.ts
  theme/      colours, spacing, radius, typography
  types/      TypeScript augmentations
  utils/      pure helpers (format.ts)
docs/         the lessons
firestore.rules                 paste into the Firebase console
```
