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
  'shopping',
  'bills',
  'health',
  'entertainment',
  'groceries',
  'vegetables',
  'savings',
  'other',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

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
