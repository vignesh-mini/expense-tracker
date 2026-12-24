# Changelog

The version lives in `app.json` (`expo.version`); the Android `versionCode` is managed by EAS (`appVersionSource: remote`, auto-incremented per build). Bump `expo.version`, add an entry here, commit, then build. Play release notes are copied from the entry.

## Unreleased

Nothing yet.

### 1.0.0

First release on Google Play. The items that were under Unreleased during development are folded in, since no earlier version was published.

- Expenses, income and transfers, with day groups, search and paid-by filters; paste-and-import from notes.
- Accounts (cash, bank, UPI, credit card) with derived balances and net worth.
- Monthly budget with per-category caps and alerts.
- Recurring entries with reminders; "remind only" rules.
- Savings goals; savings and investments kept apart from spending.
- Loans and debts with balances that include interest.
- Insights by day, month and year; category trends; CSV export; JSON backup and restore.
- Household sharing: one ledger, many phones, invite by verified email.
- Offline reading with a disk cache; honest offline strip.
- Profile with photo, email verification and in-app account deletion.
- Light "Fresh Light" theme, Manrope typeface, skeleton loading.
- Manage categories: remove the ones you never use, restore them, add your own (Settings › Categories); old entries keep their category.
- Paid from: tabs for Cash, Bank, Card and UPI, then a dropdown with only that kind's accounts; Cash is created on first use.
- Expenses tab: Day, Week and Month views; a month reads as weeks.
- Home: net balance with "In accounts · Card dues", a hint when an account is below zero, an eye to hide amounts, Income/Spent tiles that compare with the same days last month.
- Set today's balances: type what your bank app shows and the app works out the opening balance.
- Pay card bill: a Pay button on cards with dues opens a ready-filled transfer.
- Entries saved offline show "Not synced" until the server confirms them.
- Backups include the categories you removed.
- Over-the-air updates: Settings › Check for updates.
- Investments (Settings › Money): mutual funds, shares, gold, FDs, PPF and NPS with what you put in (tag your SIPs), what they are worth (you type the value) and the gain; their value now counts in net worth. Backups include them.
- Year in review: the whole year against the one before (spending and the change, savings rate, costliest, lightest and best saving months, biggest expense, where the money went, net worth over the year); offered on Home in early January and from Insights' year view.
- Fuel log (Settings › Money): add the odometer, litres and vehicle on petrol entries to see cost per km, mileage and price per litre for each vehicle, with six months of fuel spend.
- Quick add on Home: type "tea 20 cash", "petrol 500 bob" or "+50000 salary kotak", check what the app understood and save; Edit opens the full form.
- Emergency fund (Accounts or Settings): how many months of living your cash, bank and UPI money would cover, against a 3, 6 or 12 month target; switch off an FD or PPF account so it does not count.
- Tags & events: tag entries with what they were for (a trip, a wedding) and see the total across categories, by category and day range; recent tags are one tap on the entry form.
- Tax saving (Settings › Money): tag PPF, ELSS, LIC, health insurance or NPS entries with 80C, 80D or 80CCD(1B) and see each section filled towards its limit for the financial year, with untagged look-alikes to tag in one tap and a reminder on 1 March.
- Unusual spending: when a category runs well ahead of what you usually spend by the same day of the month, or one entry is far above that category's usual amount, Insights shows it and the bell tells you once.
- Bill calendar (Home › Upcoming › Calendar, or Settings): every due date of the month on one grid (recurring entries, loan EMIs, card bills, yearly expenses, likely subscriptions) with what is still to pay and what falls in the next 7 days.
- Bank SMS learns: an SMS payee you renamed once keeps your name and category next time; a card bill's two SMS (the bank's and the card's) become one transfer; when the SMS shows the bank balance and the app disagrees, Fix balance lines them up.
- Net worth history (Accounts › Net worth history): net worth at every month end as a line chart and a list, worked out from your entries and loans, for the last 12 months or all of them.
- Sinking funds: a goal can repeat every year (insurance, school fees, festivals); Goals shows yearly expenses together with what to put aside a month and what is still needed this month, and each fund starts again after its due date.
- Subscription detector: payments you type every month or year for about the same amount (Netflix, recharges, insurance) are offered as rules on the Recurring screen and Home; one tap opens the rule form filled in, the cross hides a wrong guess.
- Month review: last month next to the month before (living spending and the change, savings rate, what went up and down most, the biggest expense, no-spend days, where the money went, budget caps kept); offered on Home during the first week, by a notification on the 1st, and from Insights for any month.
- Credit card cycles: set a card's statement day, due day and limit to see the bill still to pay and its due date, this cycle's spending and the limit used; Home shows bills due within five days, and reminders fire three days before and on the due date.
- Read bank SMS automatically (Android personal build): a notification for each bank payment SMS with Add / Ignore; Add opens the entry prefilled. Missed messages are picked up when the app opens, and Home shows how many wait. Not in the Play build.
- Add from bank SMS (Settings › Data): paste one or more bank SMS and get entries ready to check, filed in the right account by its last digits (set them on each account); card bills and ATM withdrawals become transfers, entries already added are recognised by the bank reference.
- Quick picks on the Add form: the entries you make often as one-tap chips that fill in the name, amount, category and account.
- Split bills (Settings › Split bills, or "Split this bill" on the Add expense form): only your share counts as spending, who owes you what is worked out from the entries, and Settle up records a pay-back that is not income. The CSV export gains `your_share` and `split_with`.
- Safe to spend today on Home: today's share of what is left after bills still due, and a month-end forecast from the everyday pace.
- App lock (Settings › App): fingerprint, face or the phone's PIN after 30 seconds away; "Sign out instead" if the sensor fails.
- தமிழ்: Settings › App › Language. Follows the phone's language until you choose. Every screen, from sign-in to Delete account, plus error messages and backup checks.
