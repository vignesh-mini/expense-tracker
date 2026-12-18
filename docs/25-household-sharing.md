# 25 · Household sharing: several people, one ledger

Files covered: `src/features/household/` (`types.ts`, `ledger.ts` + test, `householdService.ts`, `householdSlice.ts`, `selectors.ts`, `useHouseholdLoader.ts`, `screens/HouseholdScreen.tsx`), `src/app/ledgerActions.ts`, `requireLedgerUid` in `src/app/requireUid.ts`, the `scope` argument of `useLiveData`, `generatedExpenseId` in `recurring/schedule.ts`, `firestore.rules`

## What this lesson adds

Settings → **Household**:

- **My household**: name it, add members by the email they sign in with, remove them. Members see and edit everything in your ledger: transactions, accounts, rules, loans, goals, budget.
- **Which ledger**: "My ledger" or any household shared with you. Switch, and Home, the list, reports, reminders and backups all follow.
- **Shared with me**: the households other people opened to you.

## The design decision: a household is the owner's ledger

The obvious design is a new `households/{id}` tree with every collection moved under it, plus a migration for existing users. The lesson does something smaller: the owner's existing `users/{uid}` tree **is** the household. Sharing means letting other uids through the security rules for that tree, and letting their app point at it.

What that buys: no migration, no second copy of every service, every lesson so far still true. What it costs: an owner cannot have both a private ledger and a household (members can: their own tree stays theirs). For a family app that trade is right; the exercises sketch the other design.

Three documents make it work:

| Document                                  | Written by                 | Read by            | Purpose                                        |
| ----------------------------------------- | -------------------------- | ------------------ | ---------------------------------------------- |
| `users/{owner}/settings/household`        | owner                      | owner, members     | `members: [uid]`, the list the **rules** check |
| `memberships/{member}/households/{owner}` | owner                      | member             | how the member's app **finds** the household   |
| `profiles/{uid}`                          | the user, on every sign-in | any signed-in user | invite by **email** without knowing uids       |

Adding a member writes the first two in one batch, so there is never a member who can read the ledger but cannot see it listed, or the reverse.

## Rules that read a document

```
function isMember(userId) {
  return request.auth != null
    && exists(householdPath(userId))
    && request.auth.uid in get(householdPath(userId)).data.members;
}
match /users/{userId}/expenses/{expenseId} {
  allow read, write: if isOwner(userId) || isMember(userId);
}
```

`get()` inside a rule reads one document per request and is billed as a read; `exists()` first, because `get()` on a missing document fails the whole expression instead of returning false. The settings path needs one more line: members may edit the budget and the categories, but **not** `settings/household` itself, otherwise a member could add their friends. The `memberships` rule is the quiet clever bit: the document id is the owner's uid, and only that uid may write there, so nobody can forge an entry for a ledger they do not own.

Republish the rules after this lesson; the full file is `firestore.rules`.

## One uid becomes two

Until now "the uid" meant one thing. Now there are two: the signed-in user (`state.auth.user.uid`) and the ledger they are looking at. `resolveLedgerUid` in `ledger.ts` decides the second from the first, the stored choice and the memberships (pure, tested: a choice the owner has since revoked falls back to your own ledger instead of a permission-denied screen).

Everything that touches data switched to the ledger uid in one edit each:

- Write thunks call `requireLedgerUid(getState())` instead of `requireUid`.
- `useLiveData(source, actions)` subscribes under the ledger uid; `useLiveData(..., 'user')` is for the two documents that belong to the user regardless of ledger (their household, their memberships).
- The offline cache (lesson 23) is keyed by ledger uid, so switching households swaps the cache too.

Household management itself keeps `requireUid`: you can only share what is yours.

## Switching is a sign-out

`ledgerSwitched` is handled by every data slice exactly like `userChanged(null)`: back to the initial state. The live hooks see a new uid in their dependency array, unsubscribe from the old ledger and subscribe to the new one. No slice has a "ledger" field; the uid flows through the hooks and the thunks, which is why the change stayed small.

## Two phones, one rule

With a shared ledger, two phones can run `useRecurringProcessor` for the same due date at the same moment. `planProcessing` already skips due dates that have a transaction, but both phones may plan before either has written. The fix is an id, not a lock: a generated entry's document id is `${rule.id}_${dueDate}`, so two writes land on the **same** document. Lesson 24 used the same idea for restores; it is worth remembering whenever "exactly once" is needed without coordination.

## Try it

1. Sign in on a second account (another emulator, or a friend's phone). Both accounts: Settings → Household (this publishes each profile).
2. On account A: Household → Add a member by email → B's email → Add member.
3. On account B: Settings → Household → "Shared with me" lists A's household; under "Which ledger" pick it. Home now says "December 2026 · A's household" and shows A's numbers.
4. On B, add an expense. It appears on A's phone within a second (lesson 23).
5. On A, remove B. B's app falls back to "My ledger" on the next membership snapshot.

## Exercises

- **Roles**: `members: { [uid]: 'editor' | 'viewer' }` instead of an array; viewers get `allow read` only. Hide the add buttons in the app for viewers (the rules are the real guard).
- **A separate household tree**: `households/{id}/...` with a `scope` object (`{ kind: 'user' | 'household', id }`) instead of a uid, and a one-time migration that copies a user's tree into a new household. Compare the diff size with this lesson's.
- **Who did it**: stamp `createdBy: uid` on every transaction and show the member's name on the row when the ledger is shared.

## Lesson 30 addendum: the rules, hardened

The release audit found three holes in the rules above and fixed them (see lesson 30, "Phase B"). `profiles` is no longer the lookup: `emailIndex/{email}` holds one document per VERIFIED email, readable only one at a time by id and never listable, so nobody can enumerate users, and nobody can register your address and get invited in your place (Profile → "Verify your email"). Members may write `settings/budget` and `settings/categories` only, not the owner's photo. The membership index can only be written for someone the household document lists after the same batch (`getAfter`). The service writes changed to match: every household write names its fields (`arrayUnion`, `arrayRemove`, `deleteField`, `merge`) instead of replacing the document. The rules have tests now: `npm run test:rules`.
