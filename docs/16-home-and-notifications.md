# 16 · Home tab and the notification tray

Files covered: `src/features/home/screens/HomeScreen.tsx`, `src/features/notifications/*`, `src/features/budgets/useBudgetAlerts.ts`, `src/navigation/AppTabs.tsx`, `src/navigation/FloatingTabBar.tsx`

## What this lesson adds

- A **Home** tab, first in the bar and the screen you land on: a greeting, total balance (net worth) with this month's in / out / saved under it, quick actions (expense, income, transfer, import), a savings & investments card, the accounts card and the five most recent transactions.
- A **bell** on Home with an unread badge. Tapping it opens the notification tray; budget alerts now land there as well as in the dialog and the system tray.

## A screen made only of composition

`HomeScreen` has no new data logic. Every number is a selector some other screen already used (`selectNetWorth`, `selectMonthCashFlow`, `selectMonthTotalsByCategory`, `selectBudgetAlerts`), and every card is a component the dashboard already had (`AccountsCard`, `BudgetAlertBanner`, `ExpenseItem`). The only new selector is `selectRecentTransactions`, which is `slice(0, 5)` of the sorted list.

That is the payoff of two habits from earlier lessons: derive in selectors, and keep components dumb. A new overview screen became an afternoon of layout rather than a week of logic, and it cannot disagree with the dashboard because they read the same memoized values.

"Set aside" on the savings card is the month's spending in the Savings and Investment categories. It is a honest number (money you moved out of reach), kept separate from "left from income", which is simply income minus everything spent.

## The bell: a slice with no thunks

The notification tray is a Redux slice that never talks to a server:

```ts
notificationAdded: {
  reducer(state, action: PayloadAction<AppNotification>) { state.items.unshift(action.payload); },
  prepare(input: NewNotification) {
    return { payload: { id: nanoid(), createdAt: new Date().toISOString(), read: false, ...input } };
  },
},
```

Two things to learn from it:

- **`prepare` callbacks.** Reducers must be pure: same state and action in, same state out. `nanoid()` and `new Date()` are not pure, so RTK lets you run them in `prepare`, which builds the action *before* the reducer sees it. The reducer then just stores what it is given.
- **A primitive selector.** `selectUnreadCount` returns a number. `useSelector` compares results with `===`, so the bell re-renders only when the count actually changes, never because an unrelated action created a new array.

Persistence is a side effect, so it lives in a hook, `useNotificationsSync`: one effect loads the tray from AsyncStorage once per user, another writes it back whenever `items` changes. The `loaded` flag guards the write so an empty initial state can never overwrite a saved tray before it has been read. The storage key includes the uid, so two people sharing a phone each get their own bell.

The tray is deliberately device-local. It is a log of what this phone told you, cheap to lose and not worth Firestore reads. When the app later raises reminders for due EMIs (lesson 17), they go through the same `notificationAdded` action and appear in the same tray.

## Three channels, one event

`useBudgetAlerts` now does three things when a cap is crossed: shows the dialog (immediate, in your face), posts a system notification (reaches you when the app is in the background) and adds a tray entry (a record you can come back to). One hook, one trigger, three audiences. A feature that needs to tell the user something should dispatch `notificationAdded` and let the user decide when to read it, rather than inventing its own banner.

## Navigator details

- `initialRouteName="Home"` on the tab navigator, and `headerShown: false` for that one screen because the greeting row *is* its header. The screen protects only the top safe-area edge; the floating tab bar handles the bottom.
- `TAB_ICONS` is a `Record<keyof AppTabsParamList, ...>`, so adding the Home route to the param list without adding its icons is a compile error. The type system did the checklist.
- `Notifications` is a root-stack screen, not a tab: it is reached from Home and goes back with the header arrow.

## Self-test

1. Move the id generation from `prepare` into the reducer. What does Redux's dev-mode check complain about, and why does it matter in a reducer that might be replayed?
2. Why does the bell read `selectUnreadCount` instead of `selectNotifications(...).filter(...).length` inline?
3. Remove the `loaded` guard from the save effect. Describe the exact sequence that wipes a saved tray on launch.
4. Add a "Mark as read" per row instead of marking everything read on open. Which reducer changes, and does the screen need new state?

## Later: a balance card that explains itself

A real ledger with four credit cards and no opening balances showed "Total balance −₹1,89,153" and "Over ₹19,268" with no income entered. Both numbers were correct and both read as bugs. The fixes are all display, over selectors that already existed:

- **Held vs owed.** `home/balanceSummary.ts` (pure, tested) splits `selectAccountBalances` into `inAccounts` (cash, bank, UPI), `cardDues` (positive) and `net`. With a card present the label says **Net balance** and a line under it reads "In accounts ₹… · Card dues ₹…".
- **Below zero means a missing opening balance.** `belowZero` counts cash/bank/wallet accounts under zero; the hero chip says "2 accounts below zero · Set opening balance" and opens Accounts. Derived, so it goes away by itself.
- **The eye** hides every amount on the card and the tiles. It is a device-local preference (`useHideAmounts`, AsyncStorage), like Remember me: it is about who can see this screen, not about the ledger.
- **Tiles.** "In this month" became **Income**. With no income the third tile asks "No income yet · Add income ›" instead of "Over"; real overspending wears the rose tint. Spent carries "↑ 12% vs 1–22 Nov": `sameSpanLastMonth` (period.ts) compares like with like, because this month so far against ALL of last month always looks like an improvement until the 30th.
- **Recent.** When a title is just the category name ("Other"), `ExpenseItem`'s caption names the paying account instead of repeating it.
