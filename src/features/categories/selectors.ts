/**
 * The category REGISTRY: built-ins (expense AND income), the transfer pseudo-
 * category, plus whatever the user created, merged into one lookup. Every
 * screen that needs a label, icon or colour for a category id goes through
 * here, so a custom category is a first-class citizen in the list, the
 * picker, the budget form and the dashboard without any of them knowing
 * which kind it is.
 */
import { createSelector } from '@reduxjs/toolkit';
import { CATEGORY_META, INCOME_META, TRANSFER_META, type CategoryMeta } from '@/features/expenses/categories';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  TRANSFER_CATEGORY,
  type ExpenseCategory,
} from '@/features/expenses/types';
import { selectCustomCategories } from './categoriesSlice';

export type CategoryMetaMap = Record<string, CategoryMeta>;

export const selectCategoryMetaMap = createSelector([selectCustomCategories], (custom): CategoryMetaMap => {
  const map: CategoryMetaMap = { ...CATEGORY_META, ...INCOME_META, [TRANSFER_CATEGORY]: TRANSFER_META };
  for (const item of custom) map[item.id] = { label: item.name, icon: item.icon, color: item.color };
  return map;
});

/** An id that no longer exists (deleted category, data from elsewhere) renders as "Other". */
export function getCategoryMeta(map: CategoryMetaMap, id: ExpenseCategory): CategoryMeta {
  return map[id] ?? CATEGORY_META.other;
}

export interface CategoryOption {
  id: ExpenseCategory;
  meta: CategoryMeta;
  custom: boolean;
}

/** Expense picker order: built-ins, then the user's own, then "Other" last as the escape hatch. */
export const selectCategoryOptions = createSelector([selectCustomCategories], (custom): CategoryOption[] => [
  ...EXPENSE_CATEGORIES.filter((id) => id !== 'other').map((id) => ({ id, meta: CATEGORY_META[id], custom: false })),
  ...custom.map((item) => ({
    id: item.id,
    meta: { label: item.name, icon: item.icon, color: item.color },
    custom: true,
  })),
  { id: 'other', meta: CATEGORY_META.other, custom: false },
]);

/** Income picker: a fixed list, so a plain constant rather than a selector. */
export const INCOME_OPTIONS: CategoryOption[] = INCOME_CATEGORIES.map((id) => ({
  id,
  meta: INCOME_META[id],
  custom: false,
}));
