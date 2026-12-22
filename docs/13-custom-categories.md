# 13 · Custom categories

Files covered: `src/features/categories/*`, `src/features/expenses/types.ts`, `src/features/expenses/categories.ts`, `src/features/expenses/selectors.ts`, `src/features/budgets/selectors.ts`, `src/features/budgets/budgetService.ts`

## What this lesson adds

Tap **Other** on the expense form and a panel appears: type a name, pick an icon, tap Add. The category is saved to Firestore, selected for this expense, and from then on sits next to the built-ins in the picker, the list rows, the budget form and the dashboard breakdown.

## The real change is a type

Until now `ExpenseCategory` was a closed union derived from the array:

```ts
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]; // 'food' | 'transport' | ...
```

That gave us exhaustive `Record<ExpenseCategory, CategoryMeta>` tables and compile errors for typos. It also meant the set of categories was fixed at build time. Users adding their own breaks that assumption, so the union was opened:

```ts
export type BuiltInCategory = (typeof EXPENSE_CATEGORIES)[number];
export type ExpenseCategory = BuiltInCategory | (string & {});
```

`string & {}` is a TypeScript idiom. Plain `BuiltInCategory | string` collapses to `string` and you lose autocomplete for the literals. Intersecting with an empty object keeps the literals visible to the editor while still accepting any string.

With an open type, `CATEGORY_META[category]` is no longer safe (the key may be a custom id), and the compiler said so at every call site. Each one was redirected to the registry below. That list of compile errors *was* the migration plan.

## A registry instead of a table

`CATEGORY_META` still exists, now typed `Record<BuiltInCategory, CategoryMeta>`, so adding a built-in still forces you to describe it. On top of it, `features/categories/selectors.ts` merges the user's categories from Redux:

```ts
export const selectCategoryMetaMap = createSelector([selectCustomCategories], (custom) => {
  const map: CategoryMetaMap = { ...CATEGORY_META };
  for (const item of custom) map[item.id] = { label: item.name, icon: item.icon, color: item.color };
  return map;
});

export function getCategoryMeta(map, id) {
  return map[id] ?? CATEGORY_META.other; // unknown id -> "Other", never a crash
}
```

Two consumers, two shapes:

- **Lookup by id** (`selectCategoryMetaMap` + `getCategoryMeta`): list rows, the dashboard breakdown, budget lines. Memoized, so a row's `meta` object keeps its identity until a category is actually added, which keeps `memo(ExpenseItem)` effective.
- **Ordered list** (`selectCategoryOptions`): the picker grid and the budget form. Built-ins first, then the user's own, then Other last as the escape hatch.

The fallback to "Other" matters: delete a custom category one day, or sync data from another app, and every screen keeps working.

## Storage: one document, one array

```
users/{uid}/settings/categories
{ items: [ { id: "custom-m4x1-7q2k", name: "Pet care", icon: "paw-outline", color: "#F472B6", createdAt: "..." } ] }
```

Why an array in one document rather than a sub-collection with a document per category?

- A user has a handful of categories and always needs all of them at once.
- The existing `settings` security rule already covers the path. No console change.
- Writing the whole array back on every add keeps one source of truth and no partial states.

A sub-collection earns its keep when the list is large or items are fetched individually. Neither is true here. Ids are `custom-<time>-<random>`, so they can never collide with a built-in key, and `toCustomCategory` drops malformed entries and falls back on unknown icons.

## Where validation lives

`NewCategoryPanel` checks what it can see: an empty name. The `addCustomCategory` thunk checks what needs state: a name that duplicates a built-in label or an existing custom one, case-insensitively. The screen has no business knowing every other category name, and the thunk already has `getState()`. The thunk also assigns the id, the colour (round-robin through a small palette, one less decision for the user) and the timestamp.

The panel calls `.unwrap()` and shows the rejection text inline, so "already exists" appears under the field rather than in a modal.

## The UX decision

"Other" is both a category and a door. Tapping it selects Other *and* reveals the panel. A user who really means Other just carries on; a user who wanted something specific names it and the new category is selected in one step, which is what they were trying to do when they tapped Other. A separate "+ New" tile would be cleaner in the abstract and one more thing to notice in practice.

## Self-test

1. Change `ExpenseCategory` back to the closed union. How many files fail to compile, and what does each failure tell you?
2. Why does `getCategoryMeta` fall back to Other instead of throwing?
3. A user creates "Coffee" on their phone and "coffee" on their tablet at the same moment. What ends up in Firestore, and how would you prevent it?
4. Sketch the "Manage categories" screen from the exercises: what happens to expenses when a category is deleted?

## Later: Manage categories (remove and restore)

Settings › Money › **Categories** (`categories/screens/CategoriesScreen.tsx`) answers self-test 4. Two cards: "In the picker" with a Remove chip on each row, "Removed" with Restore. Add in the header opens the same `NewCategoryPanel` with its own title.

- **Remove hides, it never deletes.** The categories document gains `hidden: string[]` (built-in or custom ids). Transactions, budget caps and rules keep pointing at the id, so history still shows "Petrol", not "Other". `setCategoryHidden` writes ONE id with `arrayUnion` / `arrayRemove` in a merge-set, the same race-free shape as adding.
- **Two selectors, two audiences.** `selectAllCategoryOptions` is everything (budget lines, this screen); `selectCategoryOptions` is the picker list, `visibleOptions(all, hidden)`. "Other" can never be hidden: it is the escape hatch and the door to creating one. The budget form uses `selectBudgetCategoryOptions` (visible + any hidden one still carrying a cap) so saving it cannot silently drop a cap.
- **Re-adding a removed name restores it** instead of creating a twin with a new id, because the old transactions point at the old id. The add thunk now returns `{ id, restored }`.
- The disk cache (`cacheCodec.ts`) carries `hiddenCategories`; a cache written before it existed decodes as "nothing hidden" rather than being thrown away. Backup restore writes the categories document with `merge: true` so it keeps `hidden`.
