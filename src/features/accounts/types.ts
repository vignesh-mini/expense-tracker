/**
 * Accounts (lesson 15): where the money physically is. Cash in the wallet,
 * the bank account, a credit card, a UPI wallet. A transaction can name the
 * account it touched, and from that every balance is DERIVED: opening
 * balance + what came in - what went out. Nothing stores a running balance,
 * so it can never drift from the transactions.
 */
import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export const ACCOUNT_TYPES = ['cash', 'bank', 'card', 'wallet'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export interface AccountTypeMeta {
  label: string;
  icon: IoniconName;
  color: string;
  /** a credit card's balance is money OWED, so it is shown differently */
  liability: boolean;
}

export const ACCOUNT_TYPE_META: Record<AccountType, AccountTypeMeta> = {
  cash: { label: 'Cash', icon: 'cash-outline', color: '#1D5A41', liability: false },
  bank: { label: 'Bank', icon: 'business-outline', color: '#1F5C8A', liability: false },
  card: { label: 'Credit card', icon: 'card-outline', color: '#8A1F4E', liability: true },
  wallet: { label: 'UPI / wallet', icon: 'phone-portrait-outline', color: '#3A3F8F', liability: false },
};

/** What the user fills in on the form. */
export interface AccountInput {
  name: string;
  type: AccountType;
  /** the balance on the day you started tracking; everything after is derived */
  openingBalance: number;
  /**
   * Lesson 40: the last digits the bank prints in its SMS ("1823" for "A/c *1823",
   * "9909" for a card "xxXX9909"), so an SMS finds its account. OPTIONAL: older
   * documents and cash accounts have none.
   */
  lastDigits?: string | null;
  /**
   * Lesson 41, credit cards only: the day of the month the bank prints the
   * statement (1–31; a 31st closes on the last day of a shorter month), the day
   * that statement must be paid by, and the credit limit. All OPTIONAL and
   * additive: a card without them simply shows no cycle (cardCycle.ts).
   */
  statementDay?: number | null;
  dueDay?: number | null;
  creditLimit?: number | null;
  /**
   * Lesson 50: false = this account's money is NOT emergency money (an FD, a PPF
   * account). OPTIONAL: missing means it counts (cards never do; see emergencyFund.ts).
   */
  emergency?: boolean | null;
}

export interface Account extends AccountInput {
  id: string;
  createdAt: string;
  updatedAt: string;
}
