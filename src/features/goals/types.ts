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

export const GOAL_COLOR_CHOICES = [
  '#34D399',
  '#60A5FA',
  '#F472B6',
  '#FBBF24',
  '#A78BFA',
  '#2DD4BF',
  '#FB923C',
  '#38BDF8',
] as const;
