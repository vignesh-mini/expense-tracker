# 50. Emergency fund meter

"If the salary stopped today, how long could I keep going?" Net worth (lesson 45) does not answer it. Net worth counts money you cannot reach quickly, and it nets a card's debt against cash. This lesson answers it in months.

## Two numbers (`accounts/emergencyFund.ts`, pure, tested)

```
months covered = money you can reach / a month of living
```

**Money you can reach**: the balances of cash, bank and UPI accounts.
- A credit card never counts: it is a debt, not a reserve.
- An account switched off on its edit screen ("Counts as emergency money") does not count either: an FD, a PPF account, money you cannot take out this week. That switch is the OPTIONAL `Account.emergency`, stored only as `false`. Missing means it counts, so older documents need nothing.
- The total never goes below zero.

**A month of living**: `monthlyLiving` averages living spending (`selectAllSpending`) over the last `LOOKBACK_MONTHS` (3) **full** months.
- The running month is left out: half a month would look cheap.
- Months before the first entry are left out: they are not "₹0 months".
- Living spending already excludes savings and settle-ups and counts split bills at your share. EMIs stay in, because they do not stop when the salary does.
- Without one full month there is no meter, and the screen says what to do.

`months covered` is rounded DOWN to one decimal: 5.97 months has not reached 6. The status is **low** (under a month), **building**, or **ready** (at the target). `shortBy` is what is missing to the target.

## The target

The target is 3, 6 or 12 months. Common advice is 3 to 6; a single-income family or a job that may end may want 12. It is a personal preference, so it is device-local like the language: `emergencySlice` (`state.emergency.target`) saved in AsyncStorage by `emergencyService`. `useEmergencyTarget` in AppTabs loads it once and saves it on every change, the two one-way effects of `useNotificationsSync`.

`selectEmergencyFund(state, today)` joins the balances (lesson 15), living spending and the target.

## The screen (`EmergencyFund`)

Open it from Accounts › **Emergency fund**, or Settings › Money.
- The hero: "If the income stopped today", **3.5 months**, "₹1,07,000 you can reach · ₹30,000 a month of living", and a bar towards the target.
- The 3 / 6 / 12 months switch.
- A status line in its tint: peach "Less than a month: build this first", sand "₹73,000 more to reach 6 months", or mint "6 months covered".
- The accounts that count, each opening its edit screen (where the switch is), with a note on what counts.
- A note on how a month of living is worked out.

## Testing

- `emergencyFund.test.ts`: three full months averaged, the running month and older months left out; only tracked months; no meter without a full month; cards and switched-off accounts excluded; months rounded down; ready and low; never below zero.
- `EmergencyFundScreen.test.tsx` (RNTL, real store): six months covered with a switched-off FD hidden; the 12-month target updates the store and the shortfall; the account form saves `emergency: false`.

## Self-test

1. Why is a credit card's balance never emergency money, even when it is in credit?
2. Why is the running month left out of the average?
3. Why are EMIs kept in "a month of living"?
4. Why is the target device-local while `emergency: false` is stored on the account?
