# 23 · Real-time sync and offline: listeners, a cache, and a strip that says so

Files covered: `src/app/useLiveData.ts`, `src/app/cacheCodec.ts` (+ test), `src/app/cache.ts`, `src/app/cacheActions.ts`, `src/app/useOfflineCache.ts`, `src/components/ConnectivityBanner.tsx`, the `subscribe*` functions in every service, the `live*` reducers in every slice, the loader hooks, `RootNavigator` and `AppTabs`

## What this lesson changes

Nothing you can tap. Everything underneath:

- Every list (transactions, accounts, rules, loans, goals, custom categories, the budget) is now a **live subscription**. Edit a transaction in the Firebase console, or on a second phone, and the list updates by itself. Pull-to-refresh is gone because there is nothing to refresh.
- Close the app, turn off Wi-Fi, open it again: the lists are **still there**, read from a cache on disk, with a strip at the top saying you are offline. Add an expense anyway; it appears at once and syncs when the network returns.

## From fetch to subscribe

Before, every service had a `fetchX`:

```ts
const snapshot = await getDocs(query(expensesCollection(uid), orderBy('date', 'desc')));
return snapshot.docs.map(toTransaction);
```

Now it has a `subscribeX` with the same query and one different verb:

```ts
return onSnapshot(
  query(expensesCollection(uid), orderBy('date', 'desc')),
  (snapshot) => onData(snapshot.docs.map(toTransaction)),
  onError,
);
```

`onSnapshot` calls back immediately with the current documents, then again after every change. The return value is the unsubscribe function. That shape, "start, get called back, stop", is exactly what a React effect wants, so one generic hook handles every slice:

```ts
useEffect(() => {
  if (!uid) return;
  dispatch(actions.started());
  return source(uid, (data) => dispatch(actions.received(data)), (error) => dispatch(actions.failed(...)));
}, [uid, dispatch, source, actions]);
```

Returning the unsubscribe function from the effect is the whole cleanup story: it runs on unmount and whenever `uid` changes, which is sign-out.

## The slice stops guessing

Lesson 07's slices patched their own list after every write: `items.unshift(added)`, `Object.assign(existing, changes)`, `items.filter(...)`. With a listener that is not just redundant, it is wrong: the write triggers a snapshot **before** the promise resolves (latency compensation), so the fulfilled handler would add the row a second time.

So every write handler now does one thing, `saving = false`, and `items` has exactly two writers: `liveReceived` (the snapshot) and `cacheRestored` (the disk cache, see below). The cross-slice reactions from lessons 18 and 20 (expenses listening to `processRecurring`, every slice listening to `deleteAll*`) went the same way: the snapshot after the batch is the reaction.

One status value was added: `'cached'`. The list came from disk, fine to display, not fine to act on. `useRecurringProcessor` waits for `'succeeded'` before it creates anything, so a stale cache can never cause a duplicate rule entry.

## Why a cache at all

The Firebase JS SDK on React Native keeps Firestore data in **memory only** (the persistent cache needs IndexedDB, which a phone does not have). While the app is alive, offline works: writes queue, snapshots fire locally, everything syncs later. Kill the app, open it offline, and every list is empty until the network returns. The cache fixes that one case.

Two files, split by what they touch:

- `cacheCodec.ts` is pure: `pickCacheData` chooses what to write, `encodeCache` / `decodeCache` move it through JSON, `sameCacheData` says whether anything changed. Tested, including the two rules that matter: a cache written for **another user** is refused (shared phones), and a slice that has not loaded yet keeps the **previous** cached value instead of overwriting it with an empty list.
- `cache.ts` talks to AsyncStorage and subscribes to the store. `store.subscribe` fires after every action, so the cheap reference check runs often and the JSON write, debounced to one second, runs rarely.

`useOfflineCache`, mounted once in `RootNavigator`, reads the cache when a user signs in (dispatching `cacheRestored`), keeps writing while they are signed in, and deletes the file when they sign out. Each slice applies `cacheRestored` only while its status is still `idle` or `loading`: disk is older than the network, so a snapshot that arrived first always wins.

## The strip

`ConnectivityBanner` uses `useNetworkState()` from `expo-network` (checked against the SDK 58 docs; included in Expo Go). Both fields are optional in its type, so only an explicit `false` counts as offline. It sits in a plain `View` above the stack navigator, which is the one place that is above every screen, tab screens included.

## Try it

1. Open the app on the emulator and the Firebase console side by side. Change an amount in the console: the list and Home update without a touch.
2. Turn off the emulator's network. The strip appears. Add an expense: it shows at once with no error.
3. Kill the app (swipe it away), still offline, and reopen: the lists are there. Turn the network on: the strip goes, the offline expense is on the server.
4. Sign out and in as another account: nothing of the first account shows, not even for a frame.

## Exercises

- Show a small "syncing…" dot while a write is pending: `onSnapshot(..., { includeMetadataChanges: true })` and `snapshot.metadata.hasPendingWrites`.
- Cache the notifications tray the same way, or argue why it already survives (hint: lesson 16).
- Make the cache per-user instead of one file: key on `uid` and skip the delete on sign-out.
