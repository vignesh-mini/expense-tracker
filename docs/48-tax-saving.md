# 48. Tax saving (80C, 80D, NPS)

Under India's old tax regime, money put into certain things lowers taxable income, each section up to a limit per financial year (1 April – 31 March). People track this on paper and remember it in March. This lesson adds it to the entries they already make.

## One optional field: `taxSection`

`Transaction.taxSection` is `'80C' | '80D' | '80CCD1B'` (NPS), optional and additive like `smsPayee`. The expense service reads anything else as `null`. The form shows a **Tax saving** chip row (`tax/components/TaxSectionPicker.tsx`: None / 80C / 80D / NPS 80CCD(1B)) only where it is likely:

- an expense in a category that often is tax-saving (`TAX_CATEGORIES`: savings, investment, health, loan, bills, other), or
- a transfer (PPF deposits are usually transfers to a PPF account), or
- an entry whose name sounds like one (`suggestTaxSection`), or
- an entry already tagged.

A tea never asks about 80C. Income never carries a tag.

## The maths (`tax/tax.ts`, pure, tested)

| Section | Limit | Typical entries |
| --- | --- | --- |
| 80C | ₹1,50,000 | PPF, ELSS, LIC premium, EPF/VPF, NSC, tax-saver FD, Sukanya Samriddhi, home-loan principal, children's tuition |
| 80D | ₹25,000 | health insurance for you and your family |
| 80CCD(1B) | ₹50,000 | NPS, on top of 80C |

- `financialYear(date)` gives the April–March year a date falls in (`2026-27`, start, end). `shiftFinancialYear` moves it by whole years.
- `taxSummary(transactions, year, today)`: for each section, the year's tagged entries, their total, the **room** left (limit − total, never below zero) and the percentage filled (capped at 100). Also the days left until 31 March (null for a past year), and **suggestions**: untagged, non-income entries of the year whose name matches a section's keywords. NPS is matched before the 80C list, and "lic" must be a whole word, so "Public library" is not LIC.
- `taxReminder(summary, today)`: 1 March of the year while 80C still has room.

What the app does NOT do is compute tax saved. That depends on the slab, the regime and other income it does not know. It adds up what you put in, and the screen says so. The 80D limit is the basic one. The screen notes that senior citizens and parents' policies allow more, rather than asking for ages.

## The screen (`Tax`, Settings › Money › Tax saving)

- The financial year with arrows (no going past the current one). The hero shows "Can still lower your tax this year" (the room across all sections) and the days left until 31 March.
- One card per section: what counts in it, "₹1,00,000 of ₹1,50,000", the room or "Limit reached", a bar, and its entries (each opens the entry).
- **Looks tax-saving**: suggestions with a **Tag 80C** button. Tagging writes only that field through `updateExpense`. The live list brings the new total back (lesson 23), so the screen adds nothing by itself.
- A note at the end: the new regime (the default since FY 2023-24) allows none of these.

## The March nudge

"80C before 31 March" is scheduled for 1 March at the reminder hour inside `useRecurringProcessor`'s cancel-all loop, like every other scheduled reminder (lessons 41, 42). It is keyed by a JSON string of `taxReminder`, so it is rebuilt only when the room changes. Filling 80C removes it.

## Testing

- `tax.test.ts`: the April–March year and its label, including the century; the keywords (NPS first, LIC as a whole word); sections filled from this year's tagged entries only and capped; suggestions skipping tagged and income entries; no days left for a past year; the 1 March nudge while there is room, and not when full or past.
- `TaxScreen.test.tsx` (RNTL, real store): the year, the room across sections, a section's total, the days left; Tag writes only `taxSection`; the form hides the picker for food, shows it for an ELSS name, and saves the section.

## Self-test

1. Why does the form not show Tax saving on every expense?
2. Why does the app add up the amount invested instead of computing the tax saved?
3. A PPF deposit made on 25 March 2027: which year does it count in, and why?
4. Why is the March reminder scheduled in the same loop as the rule reminders?
