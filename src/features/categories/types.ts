/**
 * User-defined categories (lesson 13). Built-in categories live in
 * features/expenses/categories.ts; these are the ones the user adds from the
 * "Other" tile on the expense form.
 */
import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

export type IoniconName = ComponentProps<typeof Ionicons>['name'];

export interface CustomCategory {
  /** "custom-<time>-<random>": the prefix guarantees it never collides with a built-in key */
  id: string;
  name: string;
  icon: IoniconName;
  color: string;
  createdAt: string;
}

/** What the form collects; id, colour and timestamp are assigned by the thunk. */
export interface NewCategoryInput {
  name: string;
  icon: IoniconName;
}

export const MAX_CATEGORY_NAME = 24;

/**
 * A curated icon set so every custom category looks at home next to the
 * built-ins. `satisfies` checks each name against Ionicons' own union at
 * compile time without widening the array to string[].
 */
export const CATEGORY_ICON_CHOICES = [
  'pricetag-outline',
  'home-outline',
  'school-outline',
  'paw-outline',
  'gift-outline',
  'airplane-outline',
  'fitness-outline',
  'shirt-outline',
  'cafe-outline',
  'phone-portrait-outline',
  'construct-outline',
  'book-outline',
  'musical-notes-outline',
  'people-outline',
  'card-outline',
  'bus-outline',
] as const satisfies readonly IoniconName[];

/** Colours are assigned round-robin, so the user has one less decision to make. */
export const CATEGORY_COLOR_CHOICES = [
  '#F472B6',
  '#2DD4BF',
  '#A78BFA',
  '#FB923C',
  '#60A5FA',
  '#4ADE80',
  '#F87171',
  '#C084FC',
  '#38BDF8',
  '#FBBF24',
] as const;
