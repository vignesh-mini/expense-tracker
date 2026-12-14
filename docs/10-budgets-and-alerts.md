# 10 · Budgets and alerts

Files covered: `src/features/budgets/*`, `src/services/notifications.ts`, `src/app/requireUid.ts`, `firestore.rules`, `src/navigation/AppTabs.tsx`

## What this lesson adds

- A **monthly cap** for all spending and optional **caps per category**, saved in Firestore.
- **Progress bars** on the dashboard that use the category colour while you are fine, turn amber at 80% and red past 100%.
- A **banner** on the list and the dashboard for as long as something is over.
- A **one-off alert** (in-app dialog plus a system notification) the moment a cap is crossed.

Try it: Settings → Monthly budget. Put a cap on Food that is lower than what you have already spent, save, and watch the alert fire.

## Before you run it: republish the rules

The budget lives at a new path, and Firestore denies everything that no rule allows. Copy `firestore.rules` into the console again (Firestore Database → Rules → Publish). Until you do, the Budget screen shows "Missing or insufficient permissions" when you save.

While you are there, notice the new shape of the file:

```
function isOwner(userId) {
  return request.auth != null && request.auth.uid == userId;
}

match /users/{userId}/expenses/{expenseId} {
  allow read, write: if isOwner(userId);
}
match /users/{userId}/settings/{docId} {
  allow read, write: if isOwner(userId);
}
```

Rules can declare functions. The ownership check was repeated once per path; now it is written once. Same refactoring instinct as in application code.

## Data model: one document with a fixed id

Expenses are many documents with generated ids. A budget is **one** document per user, so it gets a fixed id:

```
users/{uid}/settings/budget
{
  monthlyLimit: 20000,
  categoryLimits: { food: 6000, transport: 2000 },
  updatedAt: "2025-12-11T09:30:00.000Z"
}
```

The three Firestore write functions, and when each one fits:

| Function | Behaviour | Used for |
|---|---|---|
| `addDoc(collection, data)` | Creates a document with a **generated** id | New expense |
| `updateDoc(docRef, patch)` | Merges fields; **throws** if the document is missing | Editing an expense |
| `setDoc(docRef, data)` | Creates **or replaces** the whole document | Saving the budget |

`saveBudget` uses `setDoc` *without* `{ merge: true }` on purpose. The form always sends the complete budget, so a category cap the user cleared really disappears. With merge, the old `food: 6000` would survive a save that omitted it.

`subscribeBudget` (a one-shot `getDoc` until lesson 23) does **not** fail for a missing document. `snapshot.data()` is simply `undefined`, and `toBudget` turns that into `EMPTY_BUDGET`. A new user never hits an error path.

## The slice is a copy of expensesSlice, on purpose

Open `budgetSlice.ts` next to `expensesSlice.ts`. Same `RequestStatus` union, same `ThunkConfig`, same `try / catch / rejectWithValue`, same `userChanged` reset, same `selectors` block. When every slice reads the same way, a new teammate understands the fourth slice in two minutes.

One thing moved: `requireUid` was private to `expensesSlice`. The budget thunks need it too, so it now lives in `src/app/requireUid.ts`. Rule of thumb: duplicate once, extract on the second use.

## Cross-slice selectors

The budget slice knows caps. The expenses slice knows spending. Neither knows the other exists. `src/features/budgets/selectors.ts` joins them:

```ts
export const selectBudgetLines = createSelector(
  [selectBudget, selectMonthTotal, selectMonthTotalsByCategory],
  (budget, monthTotal, byCategory): BudgetLine[] => { ... },
);
```

Call it as `selectBudgetLines(state, '2025-12')`. Every input selector receives `(state, month)`. `selectMonthTotal` uses the month; `selectBudget` takes only `state` and ignores the rest, which is allowed in JavaScript.

Each `BudgetLine` carries `spent`, `limit`, `remaining`, `percent` and a `status`:

```ts
function statusFor(spent: number, limit: number): BudgetStatus {
  if (spent > limit) return 'over';
  if (spent >= limit * WARNING_RATIO) return 'warning'; // 0.8
  return 'ok';
}
```

`percent` is deliberately **not** clamped at 100, so the UI can say "150%". The progress bar clamps for drawing, the text does not.

The join happens in a selector rather than in a reducer for the same reason as lesson 04: stored copies drift. The moment an expense is added, every budget line is recomputed on the next read, with nothing to keep in sync.

## Alerts as a side effect of state, not of actions

The tempting place for an alert is `AddEditExpenseScreen`, right after `addExpense` succeeds. That misses every other way spending can change: an edit, a delete, another device, a future import. So `useBudgetAlerts` watches the **derived** state instead:

```ts
const lines = useAppSelector((state) => selectBudgetLines(state, currentMonthKey()));
const lastSeen = useRef<Map<BudgetKey, BudgetStatus> | null>(null);

useEffect(() => {
  if (budgetStatus !== 'succeeded' || expensesStatus !== 'succeeded') return;
  const current = new Map(lines.map((line) => [line.key, line.status]));
  const previous = lastSeen.current;
  lastSeen.current = current;
  if (!previous) return;                       // first full picture: remember, do not nag
  const escalated = lines.filter(
    (line) => SEVERITY[line.status] > SEVERITY[previous.get(line.key) ?? 'ok'],
  );
  if (escalated.length === 0) return;
  void dialog.alert(title, body, { tone: 'warning' }); // the in-app dialog from lesson 12
  void sendLocalNotification(title, body);
}, [lines, budgetStatus, expensesStatus]);
```

Three decisions worth copying:

1. **Wait for both halves.** If the budget loaded but expenses had not, every line would read "0 spent", and the real load a second later would look like a sudden escalation.
2. **Alert on transitions only.** Users who are over budget on the 20th would otherwise get the same dialog on every launch until month end, and learn to dismiss it without reading.
3. **`useRef`, not `useState`.** Remembering the previous statuses must not trigger a re-render. A ref is a box that survives renders and changes silently.

The hook is mounted in `AppTabs` because that component exists exactly as long as the user is signed in, and is an ancestor of every screen that can change spending. When the user signs out, `AppTabs` unmounts, the ref dies, and the next user starts clean.

## Local notifications with expo-notifications

| | Local | Remote (push) |
|---|---|---|
| Who asks the OS to show it | The app itself | A server, through Apple / Google |
| Needs a push token | No | Yes |
| Works in Expo Go (SDK 58, Android) | Yes | No, needs a development build |
| Example | Budget alert, reminder | "Your order shipped" |

Budget alerts are computed on the device, so local is all we need. `src/services/notifications.ts` wraps the library so nothing else imports it, mirroring `firebase.ts`:

- `setNotificationHandler` runs once at import and tells the OS to show banners while the app is in the **foreground**. Without it, the alert that fires right after you save an expense would be invisible.
- Android groups notifications into **channels** that users can mute individually; `ensureChannel` creates "Budget alerts" once. iOS has no channels.
- `sendLocalNotification` checks `getPermissionsAsync` first and returns quietly without permission. A notification must never crash the flow that triggered it.

**When to ask for permission.** Never at launch: a permission dialog with no context gets denied, and a denial is hard to undo. `BudgetScreen` asks right after a successful save, when the user has just said "warn me". That is the pattern to reuse for camera, location and the rest.

The `expo-notifications` entry in `app.json` `plugins` only matters when native projects are generated (a development build or `expo run`). Expo Go ignores it. It is there so the app keeps working when you outgrow Expo Go.

## Status colours are reserved

`theme/index.ts` gained `warning` and `warningSoft`. The progress bar borrows the category colour while things are fine and switches to amber or red only when they are not, so red always means "act". Each status also ships an icon and a word ("Over budget · 112%"), never colour alone: about one in twelve men cannot tell red from green.

## Self-test

1. Why does `saveBudget` use `setDoc` without `merge`, while `updateExpense` uses `updateDoc`?
2. Remove the `if (!previous) return;` line. What happens on the first launch after a user is already over budget?
3. The alert hook reads `currentMonthKey()` once per render. What goes wrong at midnight on the last day of the month, and how would you fix it?
4. Where would you put a "mute alerts" switch, and which file would read it?
