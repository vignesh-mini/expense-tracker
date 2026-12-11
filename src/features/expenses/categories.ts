import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import type { BuiltInCategory } from './types';

// Pull the icon-name union straight from the Ionicons component props, so a
// misspelled icon name fails at compile time rather than rendering a "?" box.
type IoniconName = ComponentProps<typeof Ionicons>['name'];

export interface CategoryMeta {
  label: string;
  icon: IoniconName;
  color: string;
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
  food: { label: 'Food & drinks', icon: 'fast-food-outline', color: '#F59E0B' },
  transport: { label: 'Transport', icon: 'car-outline', color: '#3B82F6' },
  shopping: { label: 'Shopping', icon: 'bag-handle-outline', color: '#EC4899' },
  bills: { label: 'Bills & utilities', icon: 'receipt-outline', color: '#8B5CF6' },
  health: { label: 'Health', icon: 'medkit-outline', color: '#10B981' },
  entertainment: { label: 'Entertainment', icon: 'game-controller-outline', color: '#F97316' },
  groceries: { label: 'Groceries', icon: 'cart-outline', color: '#22D3EE' },
  vegetables: { label: 'Fruits & vegetables', icon: 'leaf-outline', color: '#A3E635' },
  // Money set aside, not spent. It still counts toward the month total; see lesson 09's stretch ideas.
  savings: { label: 'Savings', icon: 'cash-outline', color: '#FACC15' },
  other: { label: 'Other', icon: 'ellipsis-horizontal-circle-outline', color: '#94A3B8' },
};
