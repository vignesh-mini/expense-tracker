# 49. Tags and events

"How much did the Goa trip cost?" has no answer in categories. The trip was food AND petrol AND a hotel AND shopping, spread over a week and mixed with ordinary days. A category says what kind of spending; a **tag** says what it was for. This lesson adds tags and the totals behind them.

## One optional field: `tags`

`Transaction.tags` is an optional list of strings, kept exactly as typed ("Goa trip", "Office"). An entry can carry several. The expense service keeps only non-empty strings and reads anything else as `null`. The form saves `null`, not `[]`, when there are none, so absent and empty read the same everywhere.

## Derived, never stored (`tags/tags.ts`, pure, tested)

- **One tag, many spellings.** Tags are matched by `personKey` (trim, collapse spaces, lower-case), the same rule as split names (lesson 38). "Goa trip", "goa trip " and "GOA TRIP" are one tag, shown in its latest spelling. `cleanTag` tidies what was typed (40 characters at most). `addTag` refuses a tag already on the entry in any spelling.
- **`allTags(transactions)`**: every tag in use with its count, spending, income and first and last dates, the most recently used first.
- **`tagDetail(transactions, key)`**: one tag with its days (first to last, both included), spending by category with percentages, and the entries, newest first. Null when no entry carries the tag any more.

There is no tag document. Rename or remove a tag on one entry and its total follows, because there is nothing else to update.

**Money follows the split rules.** `spentAmount` counts your share of a split bill. `incomeAmount` skips settle-ups and shows as "came back" (a hotel refund). Transfers (cash withdrawn for the trip) move money between your own accounts, so they are listed but counted as neither, otherwise the cash would be counted twice when it is spent.

`selectAllTags` and `selectTagDetail(state, key)` in `tags/selectors.ts` memoize them.

## Where it shows

- **The entry form**: `TagEditor` under the goal and tax pickers. The entry's tags are lavender chips with a cross. The six most recent other tags are one-tap suggestions, so a trip's tenth entry needs no typing. A field adds a new tag with Enter or the +. The draft clears in the same event that adds it.
- **Settings › Money › Tags & events** (`Tags`): every tag with "5 entries · 19 Nov – 22 Nov" and its total.
- **A tag** (`TagDetail`): the hero shows your share and the dates, days and entries, plus "₹500 came back" when there was income. Below are spending by category with bars, then every entry. **Add entry** in the header opens the form with the tag already on it (`AddEditExpense` `tag` param).

## Testing

- `tags.test.ts`: tidying and duplicate refusal; grouping by key with the latest spelling; your share of a split dinner; income kept apart; a transfer counted as neither; a tag's days, category breakdown and entry order; a tag nobody carries.
- `TagScreens.test.tsx` (RNTL, real store): the form adds a suggested and a typed tag and saves both; the list opens a tag by its key; the tag screen totals across categories with shares.

## Self-test

1. Why match tags with `personKey` instead of exactly as typed?
2. Why does a cash withdrawal tagged "Goa trip" count as neither spending nor income?
3. What would a stored tag document with a running total have to handle that the derived version gets for free?
4. Why does the form save `null` rather than an empty list?
