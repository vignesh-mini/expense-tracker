# 08 · Navigation with React Navigation 7

Files covered: `src/navigation/types.ts`, `src/navigation/RootNavigator.tsx`, `src/navigation/AppTabs.tsx`, `App.tsx`

## Mental model

A **navigator** is a component that manages a stack (or set) of **screens** and renders the right one. Navigators nest: a tab navigator can be one screen of a stack navigator. The whole tree lives inside a single `NavigationContainer`.

Our tree:

```
NavigationContainer
└─ RootNavigator (native stack)
   ├─ [signed out]
   │    ├─ Login
   │    └─ SignUp
   └─ [signed in]
        ├─ Tabs (bottom tabs, header hidden)
        │    ├─ Expenses   (ExpensesListScreen)
        │    ├─ Stats      (StatsScreen)
        │    └─ Settings   (SettingsScreen)
        └─ AddEditExpense (modal, on top of the tabs)
```

Why is `AddEditExpense` on the **root** stack rather than inside the Expenses tab? Because a modal should cover the tab bar. Screens inside a tab render *above* the tab bar; screens on the parent stack cover everything.

## The two navigator types used

| Navigator | Package | Behaviour |
|---|---|---|
| Native stack | `@react-navigation/native-stack` | Push/pop with the platform's real native transitions (UINavigationController / Fragment). Fast, native back gestures. |
| Bottom tabs | `@react-navigation/bottom-tabs` | Persistent tab bar; tabs mount lazily on first visit. |

`react-native-screens` and `react-native-safe-area-context` are peer dependencies both navigators need, which is why we installed them.

## Typing navigation

### 1. Declare the param list

```ts
export type RootStackParamList = {
  Login: undefined;                                  // no params
  SignUp: undefined;
  Tabs: NavigatorScreenParams<AppTabsParamList> | undefined;
  AddEditExpense: { expenseId?: string } | undefined; // optional params
};
```

`undefined` means "this screen takes no params". `NavigatorScreenParams<...>` lets you deep-navigate into a nested navigator: `navigate('Tabs', { screen: 'Stats' })`.

### 2. Give it to the navigator factory

```ts
const Stack = createNativeStackNavigator<RootStackParamList>();
```

Now `<Stack.Screen name="Logn" />` is a compile error.

### 3. Type a screen's props

```ts
type Props = NativeStackScreenProps<RootStackParamList, 'AddEditExpense'>;
export function AddEditExpenseScreen({ route, navigation }: Props) {
  const expenseId = route.params?.expenseId;   // typed as string | undefined
}
```

### 4. Type `useNavigation()` globally

```ts
declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
```

With this, any component can call `useNavigation()` with no generics and get `navigate('AddEditExpense', { expenseId })` fully checked. `ExpensesListScreen` uses this because it sits inside the tabs but navigates to a root-stack screen.

## The auth switch

```tsx
<Stack.Navigator>
  {status === 'signedOut' ? (
    <Stack.Group screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login" ... />
      <Stack.Screen name="SignUp" ... />
    </Stack.Group>
  ) : (
    <Stack.Group>
      <Stack.Screen name="Tabs" ... />
      <Stack.Screen name="AddEditExpense" ... />
    </Stack.Group>
  )}
</Stack.Navigator>
```

This is the pattern from the React Navigation docs ("Authentication flows"). Screens that are not rendered **cannot be navigated to**, so there is no need for `if (!user) navigate('Login')` checks anywhere. When `status` flips, React Navigation removes the old screens and shows the first screen of the new group.

`Stack.Group` applies `screenOptions` to several screens at once (the auth screens hide the header; the app screens keep it).

## Options

Options control the header, presentation and more. They can be static or a function of the route:

```tsx
<Stack.Screen
  name="AddEditExpense"
  options={({ route }) => ({
    presentation: 'modal',
    title: route.params?.expenseId ? 'Edit expense' : 'Add expense',
  })}
/>
```

`presentation: 'modal'` slides up from the bottom on iOS (with the native sheet look); on Android it is a regular push unless you add an animation.

In `AppTabs`, `screenOptions` receives `{ route }` so one function sets the correct icon for every tab, looked up in a typed `Record`.

## Navigating

| Need | Call |
|---|---|
| Go to a screen (or focus it if already in the stack) | `navigation.navigate('SignUp')` |
| Go with params | `navigation.navigate('AddEditExpense', { expenseId })` |
| Go back | `navigation.goBack()` |
| Always push a new copy (stack only) | `navigation.push('Detail', { id })` |
| Reset the whole stack | `navigation.reset({ index: 0, routes: [{ name: 'Tabs' }] })` |
| Change header at runtime | `navigation.setOptions({ title })` |

## Safe areas and headers

Headers from the navigators already respect the notch. That is why screens pass different `edges` to `<Screen>`:

| Screen | `edges` | Reason |
|---|---|---|
| Login / SignUp | default `['top', 'bottom']` | No header, no tab bar |
| Tab screens | `[]` | Tab header handles top; tab bar handles bottom |
| AddEditExpense | `['bottom']` | Stack header handles top |

Getting this wrong shows up as either content under the notch or a mysterious extra gap.

## Expo Router: the file-based alternative

Expo's default template now uses Expo Router, where the folder structure *is* the navigation:

```
app/
  _layout.tsx        ≈ RootNavigator
  (auth)/login.tsx   ≈ Login screen
  (tabs)/_layout.tsx ≈ AppTabs
  (tabs)/index.tsx   ≈ Expenses tab
  add-edit.tsx       ≈ AddEditExpense
```

It is built **on** React Navigation, so stacks, tabs, options and params are the same concepts. It adds deep links and web URLs for free. Learn this project's explicit version first; migrating is exercise 10 and will take you an afternoon.

## Self-test

1. Why would putting `AddEditExpense` inside the Expenses tab be a worse experience?
2. What does `navigate` do if the target screen is already in the stack? How does `push` differ?
3. Remove the `declare global` block. Which file stops compiling, and how would you fix it without the global?
4. Add a `Detail: { id: string }` route to the param list but no `<Stack.Screen>`. Does it compile? Does it work at runtime?

## Added in lessons 10 and 11

- The `Stats` tab became `Dashboard` in `AppTabsParamList`, so the link from the list's budget banner is `navigate('Tabs', { screen: 'Dashboard' })`: navigate into a nested navigator by naming the screen inside it.
- `Budget: undefined` joined `RootStackParamList`. It is a normal push, not a modal, because it is a settings page rather than a quick action.
- `AppTabs` now calls `useBudgetAlerts()`. A navigator component is a fine home for a hook that must live exactly as long as the signed-in UI.
