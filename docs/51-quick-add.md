# 51. Quick add by text

Quick picks (lesson 39) made repeat entries one tap. A NEW entry still meant the form: amount, category, account, Save. Most entries fit in a few words ("tea 20 cash"), so this lesson lets you type exactly that on Home.

## The parser (`expenses/quickAdd.ts`, pure, tested)

`parseQuickAdd(text, { accounts, transactions, customHints, today })` tries each word, in order, as:

1. **The amount**: the FIRST number. "₹" and commas are ignored; "12k" and "1.5k" mean thousands. A leading **+** ("+50000" or a lone "+") makes it income.
2. **A day word**: "yesterday", "yday", "nethu", "netru" mean yesterday. "today", "inniku", "indru" mean today. Spoken Tamil works because people type how they talk.
3. **An account**, each only when exactly ONE account matches:
   - 3–6 digits that are an account's `lastDigits` ("1823", lesson 40);
   - the start of an account name's FIRST word ("bob" → "BOBCARD One", "ind" → "Indian Bank");
   - a type word: "cash", "upi" / "gpay" / "phonepe" (the wallet), "card".

   Only the first word of the name is matched, deliberately: "bank charges 50" must not land in "Indian Bank", nor "tea one 20" in "BOBCARD One".

Whatever is left is the name. The category is the one you used the LAST time for the same name (`personKey` match, newest first, as in quick picks). Otherwise it is the keyword guesser (lesson 14) with your own category names first, or "other income" for income. No amount means null: nothing to save.

"2 samosa 30" reads ₹2 named "samosa 30". The first number wins, because "rent 12k 1823" needs the later number to stay free for an account. Type the amount first when the name has numbers.

## The Home bar (`expenses/components/QuickAddBar.tsx`)

A white bar under the hero with "Quick add: tea 20 cash".
- As you type it shows what it understood, before anything is saved: "Expense · ₹20.00 · tea · Food & drinks · Cash · Today".
- **Save** (or Enter) writes it through the ordinary `addExpense`, shows a toast and clears the line in the same event.
- **Edit** opens the full form with the same values, for a split, a goal, a tag or a note. The draft goes in the new `quick` param, which has the SMS draft's shape (lesson 40) without a bank reference, so the form needs no new path.
- With no account in the line, the first account is used: the full form's default.
- Without an amount it says how to write one and offers no Save.

This is the one place an entry is saved from typed text, and only because the person typed it and tapped Save after seeing the preview. SMS entries (lesson 40) stay never-auto-saved.

`selectCustomCategoryHints` in `expenses/selectors.ts` gives the parser your category names.

## Testing

- `quickAdd.test.ts`: name, amount and a type-word account; first word of a name, last digits, "k" amounts, the wallet by "upi"; income by +, rupee and comma amounts, "nethu" and "yesterday"; the learned category; first-word-only account matching; the first number winning; no amount, no entry.
- `QuickAddBar.test.tsx` (RNTL, real store): the preview, then Save writes the entry and clears the line; no Save without an amount; Edit opens the form with the parsed values, the first account and yesterday's date, and saves nothing.

## Self-test

1. Why does the parser match only the first word of an account's name?
2. Why is the FIRST number the amount and not the last?
3. Quick add saves typed text, but SMS entries are never auto-saved. What is the difference?
4. Why does Edit reuse the SMS draft's shape instead of a new form path?
