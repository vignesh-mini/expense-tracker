/**
 * ONE source of truth for categories. The array drives the UI (chips, stats)
 * and the union type is DERIVED from it, so adding 'education' here updates
 * the type everywhere automatically.
 *
 *   (typeof EXPENSE_CATEGORIES)[number]
 *   = "the type of any element of that readonly array"
 *   = 'food' | 'transport' | ... | 'other'
 */
import type { TaxSection } from '@/features/tax/tax';

export const EXPENSE_CATEGORIES = [
  'food',
  'transport',
  'petrol',
  'shopping',
  'bills',
  'health',
  'entertainment',
  'groceries',
  'fruits',
  // Key kept as 'vegetables' (it used to mean "Fruits & vegetables"): the key is
  // what Firestore stores, so renaming it would orphan every existing expense.
  'vegetables',
  // Raw meat and fish bought to cook at home (the importer used to file these under groceries).
  'nonveg',
  'savings',
  'investment',
  // EMIs and loan repayments (lesson 19); kept apart from bills so debt is visible on its own
  'loan',
  'other',
] as const;

export type BuiltInCategory = (typeof EXPENSE_CATEGORIES)[number];

/**
 * A built-in key OR the id of a category the user created (lesson 13).
 * `string & {}` is a TypeScript idiom: it accepts any string while keeping the
 * built-in literals in autocomplete and error messages. The closed union became
 * an open one the day users could add their own.
 */
export type ExpenseCategory = BuiltInCategory | (string & {});

/**
 * Money that left the account but is still yours (lesson 21): savings and
 * investments are SET ASIDE, not spent. They count against income like any
 * outflow, but not against the living-expense budget, and not as "spending"
 * on the dashboard. Loan payments are deliberately not here: an EMI is gone.
 */
export const SET_ASIDE_CATEGORIES: ReadonlySet<string> = new Set(['savings', 'investment']);

// ---------------------------------------------------------------------------
// Lesson 15: from "expenses" to "transactions".
//
// Money moves three ways: OUT (an expense), IN (income) or BETWEEN two of
// your own accounts (a transfer). One record type with a `kind` field covers
// all three, which keeps one list, one form and one set of selectors.
//
// The folder, the slice and the Firestore collection are still called
// "expenses". That is history, not design: renaming a collection means
// migrating every document, and an additive change (new fields with safe
// defaults) needs no migration at all. Older documents simply have no `kind`,
// and the service treats that as 'expense'.
// ---------------------------------------------------------------------------

export const TRANSACTION_KINDS = ['expense', 'income', 'transfer'] as const;
export type TransactionKind = (typeof TRANSACTION_KINDS)[number];

/** Where income comes from. Built-in only; custom categories are for spending. */
export const INCOME_CATEGORIES = [
  'salary',
  'business',
  'freelance',
  'interest',
  'rental',
  // employer/employee retirement contributions that never touch the bank (PF, NPS); track them into their own account
  'provident_fund',
  'gift',
  'refund',
  // money a borrower paid back to me (lesson 19); return of capital, shown as income for simplicity
  'loan_repaid',
  'other_income',
] as const;
export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];

/** The category every transfer carries, so one `category` field serves all kinds. */
export const TRANSFER_CATEGORY = 'transfer';

/**
 * Lesson 38: the category of a "settle up" entry, money a friend paid back for
 * a split bill. Like TRANSFER_CATEGORY it is never offered in a picker: the
 * Settle up screen is the only thing that writes it.
 */
export const SETTLEMENT_CATEGORY = 'settlement';

/** One other person's part of a split bill (lesson 38). Names are typed, not accounts. */
export interface SplitShare {
  name: string;
  amount: number;
}

/** What the user fills in on the form. */
export interface TransactionInput {
  kind: TransactionKind;
  title: string;
  amount: number;
  /** expense: an ExpenseCategory; income: an IncomeCategory; transfer: TRANSFER_CATEGORY */
  category: ExpenseCategory;
  /** Calendar day as "YYYY-MM-DD". Strings sort correctly and are serializable. */
  date: string;
  note: string;
  /**
   * The account the money left (expense, transfer) or entered (income).
   * null = not tracked; the app worked without accounts for its first 14 lessons.
   */
  accountId: string | null;
  /** transfers only: the receiving account */
  toAccountId: string | null;
  /** set when a recurring rule created this entry (lesson 18); null when typed by hand */
  recurringId: string | null;
  /** set when this entry is a loan payment (lesson 19), so the loan balance can be derived */
  loanId: string | null;
  /** set when this entry counts towards a savings goal (lesson 21) */
  goalId: string | null;
  /**
   * Lesson 38, expenses only: the OTHER people's parts of a bill you paid. `amount`
   * stays the whole bill (it left your account); your spending is the rest.
   * OPTIONAL, unlike the fields above: older documents and every place that
   * builds an entry without a split simply leave it out (an additive change).
   */
  split?: SplitShare[] | null;
  /** Lesson 38, income only: this entry is that person paying you back, not income. */
  settledWith?: string | null;
  /** Lesson 40: the bank's RRN / UPI reference when the entry came from an SMS; stops adding it twice. */
  smsRef?: string | null;
  /**
   * Lesson 40 phase C: the payee exactly as the SMS printed it ("PAYTM*SWIGGY"), kept
   * even after you rename the entry, so the next SMS from that payee takes YOUR name and category.
   */
  smsPayee?: string | null;
  /**
   * Lesson 48: the tax-saving section this entry counts towards (80C, 80D, 80CCD1B),
   * picked on the form. OPTIONAL; see features/tax/tax.ts.
   */
  taxSection?: TaxSection | null;
  /**
   * Lesson 49: what this was FOR, across categories ("Goa trip", "Wedding"), as typed.
   * OPTIONAL; tags are matched by personKey and everything about them is derived (features/tags).
   */
  tags?: string[] | null;
  /**
   * Lesson 52, petrol entries only: the odometer reading at the fill (km), the litres and
   * the vehicle ("Bike", "Car"). All OPTIONAL; mileage and cost per km come from features/fuel.
   */
  odometer?: number | null;
  litres?: number | null;
  vehicle?: string | null;
  /**
   * Lesson 54: the investment holding this money went into (an investment/savings expense)
   * or came out of (income: a redemption, a dividend). OPTIONAL; see features/investments.
   */
  holdingId?: string | null;
}

/** What is stored in Firestore and in Redux: the input plus server-side fields. */
export interface Transaction extends TransactionInput {
  id: string;
  /** ISO timestamps as strings; Firestore Timestamp objects are not serializable for Redux. */
  createdAt: string;
  updatedAt: string;
}
