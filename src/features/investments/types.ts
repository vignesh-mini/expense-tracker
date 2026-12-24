/**
 * Investments (lesson 54): what you own and what it is worth. A HOLDING is one
 * thing you invest in: a mutual fund, shares, gold, an FD, PPF, NPS.
 *
 * What went IN is derived, like a goal's progress (lesson 21): the starting
 * amount plus every transaction tagged with the holding's id (an investment
 * or savings expense, the SIP); what came OUT is income tagged with it (a
 * redemption, a dividend). What it is WORTH is typed by you from the fund's
 * app or statement, because no free source knows every Indian fund, share and
 * FD, and the app talks to nothing but Firebase.
 */
import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export const HOLDING_TYPES = ['mutualFund', 'stock', 'gold', 'fd', 'ppf', 'nps', 'epf', 'other'] as const;
export type HoldingType = (typeof HOLDING_TYPES)[number];

export const HOLDING_TYPE_META: Record<HoldingType, { icon: IoniconName; color: string }> = {
  mutualFund: { icon: 'pie-chart-outline', color: '#2E78B7' },
  stock: { icon: 'trending-up-outline', color: '#5A5FC7' },
  gold: { icon: 'diamond-outline', color: '#B7861A' },
  fd: { icon: 'lock-closed-outline', color: '#14857E' },
  ppf: { icon: 'shield-checkmark-outline', color: '#0B8A5F' },
  nps: { icon: 'umbrella-outline', color: '#C2622D' },
  epf: { icon: 'briefcase-outline', color: '#1F8FB0' },
  other: { icon: 'wallet-outline', color: '#5B6B63' },
};

export interface HoldingInput {
  name: string;
  type: HoldingType;
  /** money already in it when tracking began */
  startingInvested: number;
  /** what it is worth, as last typed */
  currentValue: number;
  /** "YYYY-MM-DD" the value was typed */
  valueDate: string;
  note: string;
  /** sold or matured: out of the totals and the pickers, kept for history */
  closed: boolean;
}

export interface Holding extends HoldingInput {
  id: string;
  createdAt: string;
  updatedAt: string;
}
