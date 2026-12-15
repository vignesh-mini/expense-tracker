/**
 * Loans and debts (lesson 19), in both directions:
 *   owed  = money I borrowed and must pay back (gold loan, EMI, hand loan)
 *   lent  = money I gave and expect back (a friend, a relative)
 *
 * A loan document holds the TERMS. What has been paid is DERIVED from the
 * transactions tagged with its id, so the balance can never disagree with the
 * payment history (the same rule as account balances, lesson 15).
 */
import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export const LOAN_DIRECTIONS = ['owed', 'lent'] as const;
export type LoanDirection = (typeof LOAN_DIRECTIONS)[number];

export const DIRECTION_LABEL: Record<LoanDirection, string> = { owed: 'I owe', lent: 'Owed to me' };

export const LOAN_TYPES = ['personal', 'gold', 'vehicle', 'home', 'education', 'credit_card', 'hand', 'other'] as const;
export type LoanType = (typeof LOAN_TYPES)[number];

export const LOAN_TYPE_META: Record<LoanType, { label: string; icon: IoniconName; color: string }> = {
  personal: { label: 'Personal', icon: 'person-outline', color: '#1F5C8A' },
  gold: { label: 'Gold loan', icon: 'diamond-outline', color: '#7A5410' },
  vehicle: { label: 'Vehicle', icon: 'car-sport-outline', color: '#1D5A41' },
  home: { label: 'Home', icon: 'home-outline', color: '#8A1F4E' },
  education: { label: 'Education', icon: 'school-outline', color: '#3A3F8F' },
  credit_card: { label: 'Credit card', icon: 'card-outline', color: '#8A2F1F' },
  // "kai kadan": an informal loan between people, usually interest-free
  hand: { label: 'Hand loan', icon: 'people-outline', color: '#145E5A' },
  other: { label: 'Other', icon: 'ellipsis-horizontal-circle-outline', color: '#5B6B63' },
};

export interface LoanInput {
  direction: LoanDirection;
  type: LoanType;
  /** the other side: a bank, a shop, a person */
  party: string;
  title: string;
  /** the original amount */
  principal: number;
  /** annual interest in percent; 0 for interest-free */
  interestRate: number;
  /** the planned instalment, or null for pay-when-you-can */
  emi: number | null;
  /** day of month the instalment is due (1-28), or null */
  dueDay: number | null;
  startDate: string;
  /** planned number of instalments, or null for open-ended */
  tenureMonths: number | null;
  /** default account for payments */
  accountId: string | null;
  note: string;
  /** settled: hidden from totals and reminders, kept for history */
  closed: boolean;
}

export interface Loan extends LoanInput {
  id: string;
  createdAt: string;
  updatedAt: string;
}
