/**
 * The category REGISTRY: built-ins (expense AND income), the transfer pseudo-
 * category, plus whatever the user created, merged into one lookup. Every
 * screen that needs a label, icon or colour for a category id goes through
 * here, so a custom category is a first-class citizen in the list, the
 * picker, the budget form and the dashboard without any of them knowing
 * which kind it is.
 */
import { createSelector } from '@reduxjs/toolkit';
import {
  CATEGORY_META,
  INCOME_META,
  SETTLEMENT_META,
  TRANSFER_META,
  type CategoryMeta,
} from '@/features/expenses/categories';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  SETTLEMENT_CATEGORY,
  TRANSFER_CATEGORY,
  type ExpenseCategory,
} from '@/features/expenses/types';
import { selectLanguage } from '@/i18n/languageSlice';
import { stringsFor } from '@/i18n/locale';
import { selectCustomCategories, selectHiddenCategories } from './categoriesSlice';

export type CategoryMetaMap = Record<string, CategoryMeta>;

/**
 * The built-in categories with their names in the CURRENT language (lesson 35).
 * Icons and colours come from the tables in expenses/categories.ts; only the
 * label is swapped. Custom categories keep the name the user typed.
 */
const selectBuiltInMeta = createSelector([selectLanguage], (language): CategoryMetaMap => {
  const t = stringsFor(language);
  const map: CategoryMetaMap = {};
  for (const id of EXPENSE_CATEGORIES) map[id] = { ...CATEGORY_META[id], label: t.categories[id] };
  for (const id of INCOME_CATEGORIES) map[id] = { ...INCOME_META[id], label: t.incomeCategories[id] };
  map[TRANSFER_CATEGORY] = { ...TRANSFER_META, label: t.transferCategory };
  map[SETTLEMENT_CATEGORY] = { ...SETTLEMENT_META, label: t.splits.paidBackCategory };
  return map;
});

export const selectCategoryMetaMap = createSelector(
  [selectCustomCategories, selectBuiltInMeta],
  (custom, builtIn): CategoryMetaMap => {
    const map: CategoryMetaMap = { ...builtIn };
    for (const item of custom) map[item.id] = { label: item.name, icon: item.icon, color: item.color };
    return map;
  },
);

/** An id that no longer exists (deleted category, data from elsewhere) renders as "Other". */
export function getCategoryMeta(map: CategoryMetaMap, id: ExpenseCategory): CategoryMeta {
  return map[id] ?? map.other ?? CATEGORY_META.other;
}

/**
 * What a row shows as its title (lesson 35). An entry saved without a name
 * stored its category's English label ("Other", "Groceries") as the title, so
 * in Tamil the row read "Other" over "மற்றவை". A title that is exactly the
 * built-in English label (or empty) is shown as the category's label in the
 * current language; anything the user typed is shown as typed.
 */
export function displayTitle(title: string, category: ExpenseCategory, meta: CategoryMeta): string {
  const trimmed = title.trim();
  const english =
    (CATEGORY_META as Record<string, CategoryMeta>)[category]?.label ??
    (INCOME_META as Record<string, CategoryMeta>)[category]?.label ??
    (category === TRANSFER_CATEGORY ? TRANSFER_META.label : undefined) ??
    (category === SETTLEMENT_CATEGORY ? SETTLEMENT_META.label : undefined);
  if (!trimmed || (english && trimmed.toLowerCase() === english.toLowerCase())) return meta.label;
  return title;
}

export interface CategoryOption {
  id: ExpenseCategory;
  meta: CategoryMeta;
  custom: boolean;
}

/**
 * EVERY expense category, removed ones included, in picker order: built-ins,
 * then the user's own, then "Other" last as the escape hatch. For places that
 * must still see a removed category (budget lines, the Categories screen).
 */
export const selectAllCategoryOptions = createSelector(
  [selectCustomCategories, selectBuiltInMeta],
  (custom, builtIn): CategoryOption[] => [
    ...EXPENSE_CATEGORIES.filter((id) => id !== 'other').map((id) => ({ id, meta: builtIn[id], custom: false })),
    ...custom.map((item) => ({
      id: item.id,
      meta: { label: item.name, icon: item.icon, color: item.color },
      custom: true,
    })),
    { id: 'other', meta: builtIn.other, custom: false },
  ],
);

/** The removed ids as a Set, for O(1) "is this hidden?" checks. */
export const selectHiddenCategoryIds = createSelector([selectHiddenCategories], (hidden) => new Set(hidden));

/** Pure: drop the removed categories; "Other" always survives (it is the door to creating one). */
export function visibleOptions(options: CategoryOption[], hidden: ReadonlySet<string>): CategoryOption[] {
  return options.filter((option) => option.id === 'other' || !hidden.has(option.id));
}

/** What the pickers show: every category the user has NOT removed (lesson 13, "Manage categories"). */
export const selectCategoryOptions = createSelector(
  [selectAllCategoryOptions, selectHiddenCategoryIds],
  visibleOptions,
);

/** Income picker: a fixed list, but its names follow the language, so a selector (lesson 35). */
export const selectIncomeOptions = createSelector([selectBuiltInMeta], (builtIn): CategoryOption[] =>
  INCOME_CATEGORIES.map((id) => ({ id, meta: builtIn[id], custom: false })),
);
