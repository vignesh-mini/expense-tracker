/**
 * Savings goals (lesson 21): "₹1,00,000 for the bike by June". A goal holds
 * the TARGET; progress is derived from transactions tagged with its id (a
 * savings or investment expense, or a transfer into a savings account), plus
 * whatever was already saved when the goal was created.
 */
import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

export type IoniconName = ComponentProps<typeof Ionicons>['name'];

export interface GoalInput {
  title: string;
  targetAmount: number;
  /** "YYYY-MM-DD" or null for "whenever" */
  targetDate: string | null;
  /** money already put aside before tracking began */
  startingAmount: number;
  icon: IoniconName;
  color: string;
  note: string;
  /** reached or abandoned: hidden from pickers and Home, kept for history */
  closed: boolean;
}

export interface Goal extends GoalInput {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export const GOAL_ICON_CHOICES = [
  'flag-outline',
  'shield-checkmark-outline',
  'airplane-outline',
  'home-outline',
  'car-outline',
  'bicycle-outline',
  'school-outline',
  'medkit-outline',
  'gift-outline',
  'phone-portrait-outline',
  'diamond-outline',
  'heart-outline',
] as const satisfies readonly IoniconName[];

// Mid-dark hues (lesson 27) so the ring and icon read on white; the first is the spec's emerald.
export const GOAL_COLOR_CHOICES = [
  '#0B8A5F',
  '#2E78B7',
  '#B83A6B',
  '#B7861A',
  '#5A5FC7',
  '#14857E',
  '#C2622D',
  '#1F8FB0',
] as const;

export type GoalColor = (typeof GOAL_COLOR_CHOICES)[number];

/**
 * A human name per swatch, for the colour picker's accessibility labels (release audit H11): a
 * screen reader saying "Colour #B83A6B" tells nobody anything, "Raspberry" does. The hex stays the
 * stored value, so the names can change without touching a single goal document.
 */
export const GOAL_COLOR_NAMES: Record<GoalColor, string> = {
  '#0B8A5F': 'Emerald',
  '#2E78B7': 'Blue',
  '#B83A6B': 'Raspberry',
  '#B7861A': 'Mustard',
  '#5A5FC7': 'Indigo',
  '#14857E': 'Teal',
  '#C2622D': 'Rust',
  '#1F8FB0': 'Sea blue',
};
