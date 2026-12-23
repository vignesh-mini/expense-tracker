import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { tints, type TintName } from '@/theme';
import type { BuiltInCategory, IncomeCategory } from './types';

// Pull the icon-name union straight from the Ionicons component props, so a
// misspelled icon name fails at compile time rather than rendering a "?" box.
type IoniconName = ComponentProps<typeof Ionicons>['name'];

export interface CategoryMeta {
  label: string;
  icon: IoniconName;
  /** the icon, chart and dot colour: the TEXT half of a tint pair, readable on white */
  color: string;
  /** the pale chip behind the icon (spec 4.3); custom categories have none and get a wash */
  fill?: string;
}

/** A built-in's colours come from one tint pair (lesson 27), so icon and chip always match. */
function tinted(label: string, icon: IoniconName, tint: TintName): CategoryMeta {
  return { label, icon, color: tints[tint].text, fill: tints[tint].fill };
}

/** The chip behind a category's icon: its own fill, or its colour at 12% for a custom category. */
export function categoryFill(meta: CategoryMeta): string {
  return meta.fill ?? (meta.color.length === 7 ? `${meta.color}1F` : tints.neutral.fill);
}

/**
 * `Record<BuiltInCategory, CategoryMeta>` forces an entry for EVERY built-in
 * category. Add a key to EXPENSE_CATEGORIES without adding it here and
 * TypeScript refuses to compile. That is the kind of safety net types are for.
 *
 * User-created categories are NOT in this table; they live in Redux
 * (features/categories) and are merged with these by selectCategoryMetaMap.
 */
export const CATEGORY_META: Record<BuiltInCategory, CategoryMeta> = {
  // Spec 10.4 fixes four of these: Food & drinks = sand, Health = mint, Groceries = lavender, Other = neutral.
  food: tinted('Food & drinks', 'restaurant-outline', 'sand'),
  transport: tinted('Transport', 'car-outline', 'sky'),
  // Fuel is split out of Transport: for most households it is the single
  // biggest travel cost and deserves its own budget cap.
  petrol: tinted('Petrol', 'speedometer-outline', 'teal'),
  shopping: tinted('Shopping', 'bag-handle-outline', 'rose'),
  bills: tinted('Bills & utilities', 'receipt-outline', 'lavender'),
  health: tinted('Health', 'medkit-outline', 'mint'),
  entertainment: tinted('Entertainment', 'game-controller-outline', 'peach'),
  groceries: tinted('Groceries', 'cart-outline', 'lavender'),
  // Ionicons has no fruit glyph; 'nutrition' is its apple.
  fruits: tinted('Fruits', 'nutrition-outline', 'rose'),
  vegetables: tinted('Vegetables', 'leaf-outline', 'mint'),
  // Ionicons has no drumstick or meat glyph; 'paw' (an animal) covers chicken, mutton, fish and the rest without singling one out.
  nonveg: tinted('Non-veg', 'paw-outline', 'peach'),
  // Money set aside, not spent (lesson 21): sand, the "set aside" tint.
  savings: tinted('Savings', 'cash-outline', 'sand'),
  // Savings = money parked (FD, RD, chit); Investment = money put at risk (SIP, stocks, gold).
  investment: tinted('Investment', 'trending-up-outline', 'sand'),
  loan: tinted('Loan & EMI', 'calculator-outline', 'peach'),
  other: tinted('Other', 'ellipsis-horizontal', 'neutral'),
};

/**
 * Income sources (lesson 15). Same shape as the expense table so the list,
 * the registry and the form treat both kinds the same way. Greens and teals
 * so income reads as "in" next to the warmer expense colours (mint and teal tints).
 */
export const INCOME_META: Record<IncomeCategory, CategoryMeta> = {
  salary: tinted('Salary', 'briefcase-outline', 'mint'),
  business: tinted('Business', 'storefront-outline', 'teal'),
  freelance: tinted('Freelance', 'laptop-outline', 'mint'),
  interest: tinted('Interest', 'analytics-outline', 'sky'),
  rental: tinted('Rent received', 'home-outline', 'teal'),
  provident_fund: tinted('PF / retirement', 'shield-checkmark-outline', 'sand'),
  gift: tinted('Gift', 'gift-outline', 'rose'),
  refund: tinted('Refund', 'return-down-back-outline', 'sky'),
  loan_repaid: tinted('Loan repaid to me', 'return-up-back-outline', 'teal'),
  other_income: tinted('Other income', 'add-circle-outline', 'neutral'),
};

/** Money moved between two of your own accounts: neither spent nor earned. */
export const TRANSFER_META: CategoryMeta = tinted('Transfer', 'swap-horizontal-outline', 'lavender');

/** Lesson 38: a friend paying back a split bill. Never in a picker, like Transfer. */
export const SETTLEMENT_META: CategoryMeta = tinted('Paid back', 'people-outline', 'mint');
