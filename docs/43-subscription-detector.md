# 43. Subscription detector

Netflix, the phone recharge, the gym, the car insurance: payments that come back every month or every year, typed by hand each time because nobody set up a rule. Every one of them is a rule waiting to happen. Once it is a rule, the app enters it on its own, reminds you before it is due (lesson 18) and counts it in "bills still due" for Safe to spend (lesson 37). The detector finds them in your history and turns each into a rule with one tap.

## What counts as a repeat (`recurring/repeats.ts`, pure, tested)

```
same payment  = same name (personKey: trimmed, lower-case), plain expenses only
monthly       = the newest REPEAT_MIN_COUNT (3) payments, each 25–35 days after the one before
yearly        = the newest REPEAT_MIN_COUNT_YEARLY (2) payments, 350–380 days apart
steady        = each within AMOUNT_TOLERANCE (±10%) of the latest amount
alive         = the next one is at most 10 days late (monthly) or 30 days late (yearly)
```

It walks back from the newest payment and stops at the first gap or amount that does not fit, so a run must be recent and unbroken. Two entries on the same day (a double tap) count once. Monthly wins over yearly.

Left out, like quick picks (lesson 39): entries a rule made (`recurringId`), loan payments, goal contributions, split bills, pay-backs and transfers. Also anything a rule already COVERS, by the same name. That is a deliberately simple test: a rule called "Netflix" covers the hand-typed "netflix ". A rule named differently from its entries will not, and the cross is there for that.

The suggestion carries everything the rule form needs: the latest title, amount, category and account, the frequency, and `nextDate`, the next expected payment AFTER today. The rule starts there, so it never enters a payment you already typed this month. `yearlyCost` (12× for monthly) sorts the list dearest first: that is where cancelling one saves the most.

## The one stored thing: "Not a repeat"

A suggestion can be wrong (you buy petrol for the same amount every month, and it is not a subscription). The cross hides it, and that answer is the only part that cannot be derived. It lives in `repeatsSlice` (key `name|frequency`) and in AsyncStorage per LEDGER (`repeats.dismissed.{uid}`), synced by `useDismissedRepeats` with the same two one-way effects as the notification tray. It is device-local on purpose: a small preference, cheap to lose, not worth a Firestore document and a rules change. The slice resets on sign-out and on a ledger switch, and `uid` says whose list is loaded.

`selectRepeatSuggestions(state, today)` returns nothing until the rules (`succeeded` or `cached`) AND the dismissed list have loaded. Otherwise every start would flash a suggestion for a payment a rule already covers.

## Where it shows

- **Recurring**: a "Looks like it repeats" card above the rules (`components/RepeatSuggestions.tsx`). A row opens `AddEditRecurring` with `prefill` (which now also accepts `frequency` and `startDate`; `ruleFromPrefill` honours them). The cross hides it with a toast. With more than one, "Together ₹X a year".
- **Home**: a teal strip, "2 payments look like subscriptions", opening Recurring.

When the rule is saved, its name covers the payments and the suggestion disappears on its own: nothing to clean up.

## Testing

- `repeats.test.ts`: a monthly run and its next date after today; fewer than three; a small price rise versus a different amount; an irregular gap; a stopped subscription; a yearly payment; covered by a rule, dismissed, rule-made, transfers; the same day twice; dearest first.
- `RepeatSuggestions.test.tsx` (RNTL, real store): the card offers a payment typed three months running and opens the rule form with the full prefill; the cross hides it and records `netflix|monthly`; nothing shows before the dismissed list loads; `ruleFromPrefill` takes the detected schedule.

## Self-test

1. Why does the rule start at the next payment after today, not at the last one?
2. Why does the detector walk back from the newest payment instead of counting every match in the history?
3. "Not a repeat" is stored, everything else is derived. Why can that one answer not be derived?
4. What would show for a moment on every start if the selector did not wait for the rules to load?
