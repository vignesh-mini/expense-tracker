# 02 · TypeScript essentials (as used in this app)

This is not a general TypeScript tutorial. It lists every TypeScript feature the codebase relies on, shows the real line, and says why that feature was chosen. Open the named file next to each section.

## 1. `interface` for object shapes

`src/features/auth/types.ts`

```ts
export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
}
```

Use `interface` for "this is the shape of an object". `email: string | null` is honest: Firebase can return no email (phone sign-in, anonymous auth). Making it `string` would be a lie the compiler cannot catch.

**`extends` composes shapes:**

```ts
export interface SignUpInput extends Credentials {
  displayName: string;
}
```

## 2. `type` for unions and everything else

`src/features/auth/types.ts`

```ts
export type AuthStatus = 'checking' | 'signedOut' | 'signedIn';
```

A **union of string literals**. Only those three strings are allowed; `status = 'loggedIn'` is a compile error. Compare with `isLoggedIn: boolean`, which cannot express "we do not know yet" and leads to the login screen flashing on launch.

Rule used throughout: **`interface` for objects, `type` for unions, tuples and derived types.**

## 3. `as const` + indexed access = one source of truth

`src/features/expenses/types.ts`

```ts
export const EXPENSE_CATEGORIES = ['food', 'transport', /* ... */ 'other'] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
```

- Without `as const` the array's type is `string[]` and the information is lost.
- With it, the type is a readonly tuple of exact strings.
- `typeof X` = "the type of that value". `[number]` = "the type of any element". Result: `'food' | 'transport' | ... | 'other'`.

Now the UI loops over the array and the type guards the data, and they can never disagree.

## 4. `Record<K, V>` for exhaustive maps

`src/features/expenses/categories.ts`

```ts
export const CATEGORY_META: Record<ExpenseCategory, CategoryMeta> = { food: {...}, ... };
```

`Record` means "an object with exactly these keys". Add `'education'` to the categories array and this line turns red until you add its metadata. Try it.

## 5. Generics: types that take parameters

`src/features/auth/authSlice.ts`

```ts
export const signIn = createAsyncThunk<AuthUser, Credentials, { rejectValue: string }>(
  'auth/signIn',
  async (credentials, { rejectWithValue }) => { ... },
);
```

The three angle-bracket arguments are **type parameters**:

1. `AuthUser`: what the thunk resolves with (`action.payload` on fulfilled)
2. `Credentials`: what you must pass when dispatching
3. `{ rejectValue: string }`: what `action.payload` is on rejection

Now `dispatch(signIn({ email }))` fails to compile because `password` is missing. Generics let a library be strict about *your* types.

Another generic in `src/components/EmptyState.tsx`:

```ts
type IoniconName = ComponentProps<typeof Ionicons>['name'];
```

`ComponentProps<C>` extracts the props type of a component; `['name']` picks one prop. We get the union of all 1,300+ valid icon names without typing a single one. Misspell `'wallet-outlin'` and the compiler catches it.

## 6. Utility types: `Partial`, `Record`, `Omit`, `Pick`

`src/features/expenses/expensesService.ts`

```ts
export interface ExpenseUpdate {
  id: string;
  changes: Partial<ExpenseInput>;   // every field optional
}
```

`Partial<T>` makes all properties optional: ideal for "update only these fields".

`src/features/expenses/screens/AddEditExpenseScreen.tsx`

```ts
type FieldErrors = Partial<Record<'title' | 'amount' | 'date', string>>;
```

Read inside-out: an object whose keys are those three strings, each a string, all optional.

Not used yet but worth knowing: `Omit<Expense, 'id'>` (everything except id), `Pick<Expense, 'id' | 'title'>` (only those).

## 7. Typed component props and `extends TextInputProps`

`src/components/TextField.tsx`

```ts
interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string;
}
export function TextField({ label, error, style, ...inputProps }: TextFieldProps) { ... }
```

Our field accepts everything a `TextInput` accepts plus two of our own. The `...inputProps` rest spread forwards the remainder. This is how every design system wraps primitives.

`?` after a property name means optional. `error?: string` is `string | undefined`.

## 8. Narrowing: `unknown`, `instanceof`, `?.`, `??`

`src/services/firebaseErrors.ts`

```ts
export function toErrorMessage(error: unknown): string {
  if (error instanceof FirebaseError) return FRIENDLY_MESSAGES[error.code] ?? `...`;
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Please try again.';
}
```

- In a `catch`, the error is `unknown`: TypeScript refuses to let you touch `.code` until you prove what it is. `instanceof` is that proof (a **type guard**).
- `??` (nullish coalescing) gives a fallback only for `null`/`undefined`, unlike `||` which also replaces `0` and `''`.
- `?.` (optional chaining) in `state.auth.user?.uid` reads `uid` only if `user` is not null.

## 9. `import type` and circular dependencies

`src/features/expenses/expensesSlice.ts`

```ts
import type { RootState } from '@/app/store';
```

`store.ts` imports the slice, and the slice imports `RootState` from the store. At runtime that would be a circular import (and a classic source of `undefined` reducers). `import type` is erased during compilation, so no runtime cycle exists. Use it whenever you only need a type.

## 10. Inferring types instead of writing them

`src/app/store.ts`

```ts
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
```

We never write out the state shape by hand. Add a slice to the store and `RootState` grows automatically. Hand-written types drift; inferred types cannot.

## 11. Module augmentation and global declarations

`src/types/firebase-auth-react-native.d.ts`

```ts
declare module 'firebase/auth' {
  function getReactNativePersistence(storage: ReactNativeAsyncStorage): Persistence;
}
```

A `.d.ts` file adds declarations without emitting code. Here we patch a library whose React Native build exists at runtime but whose typings do not mention it. The file comment explains the exact cause.

`src/navigation/types.ts`

```ts
declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
```

**Interface merging**: React Navigation declares an empty `RootParamList`; we extend it with our routes, and now `useNavigation()` is typed everywhere with no generics.

## 12. Template literal types

`src/features/expenses/screens/StatsScreen.tsx`

```tsx
<View style={{ width: `${row.percent}%` }} />
```

React Native's `width` accepts `number | \`${number}%\``. TypeScript checks that the template string really ends in `%`.

## 13. `strict: true` in practice

What strict mode caught while building this project (so you know it earns its keep):

- Every `catch (error)` is `unknown`, which forced the central `toErrorMessage` function.
- `user?.email` had to be handled as possibly `null` in Settings, hence the avatar fallback chain.
- `ListEmptyComponent` does not accept `null`, only `undefined` or an element.

## Quick self-test

1. What is the type of `EXPENSE_CATEGORIES[0]`? What would it be without `as const`?
2. Why does `import type` avoid a runtime circular dependency?
3. Change `email: string | null` to `email: string` in `AuthUser`. Where does TypeScript complain, and why is the complaint correct?
4. What does `Partial<Record<'a' | 'b', number>>` expand to?
