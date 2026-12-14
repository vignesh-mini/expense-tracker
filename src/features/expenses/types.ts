/**
 * ONE source of truth for categories. The array drives the UI (chips, stats)
 * and the union type is DERIVED from it, so adding 'education' here updates
 * the type everywhere automatically.
 *
 *   (typeof EXPENSE_CATEGORIES)[number]
 *   = "the type of any element of that readonly array"
 *   = 'food' | 'transport' | ... | 'other'
 */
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
  'savings',
  'investment',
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

/** What the user fills in on the form. */
export interface ExpenseInput {
  title: string;
  amount: number;
  category: ExpenseCategory;
  /** Calendar day as "YYYY-MM-DD". Strings sort correctly and are serializable. */
  date: string;
  note: string;
}

/** What is stored in Firestore and in Redux: the input plus server-side fields. */
export interface Expense extends ExpenseInput {
  id: string;
  /** ISO timestamps as strings; Firestore Timestamp objects are not serializable for Redux. */
  createdAt: string;
  updatedAt: string;
}
