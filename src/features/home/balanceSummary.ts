/**
 * What the Home balance card says, pure (tested in __tests__/balanceSummary.test.ts).
 *
 * One number summing every account mixed two different things: money you HAVE
 * (cash, bank, UPI) and money you OWE on credit cards. A user with four cards
 * saw "−₹1,89,153" and could not tell whether that was a debt or a bug. The
 * card now keeps the net as its headline but explains it underneath:
 * "In accounts ₹42,000 · Card dues ₹2,31,153".
 *
 * It also counts the accounts that CANNOT really be below zero (cash, bank,
 * wallet). A negative there almost always means the opening balance was never
 * entered, so Home offers to fix that instead of showing a scary number.
 */
import type { AccountBalance } from '@/features/accounts/balances';
import { ACCOUNT_TYPE_META } from '@/features/accounts/types';
import { round2, sumMoney } from '@/utils/money';

export interface BalanceSummary {
  /** cash + bank + UPI / wallet balances (may itself be negative while openings are missing) */
  inAccounts: number;
  /** what is owed on credit cards, as a POSITIVE number; a card in credit lowers it */
  cardDues: number;
  /** inAccounts − cardDues: the same total the card always showed */
  net: number;
  /** true when at least one credit card exists, so the breakdown line means something */
  hasCards: boolean;
  /** money-holding accounts below zero: almost always a missing opening balance */
  belowZero: number;
}

export function summarizeBalances(rows: readonly AccountBalance[]): BalanceSummary {
  const holdings = rows.filter((row) => !ACCOUNT_TYPE_META[row.account.type].liability);
  const cards = rows.filter((row) => ACCOUNT_TYPE_META[row.account.type].liability);
  const inAccounts = sumMoney(holdings.map((row) => row.balance));
  // A card's balance is negative while money is owed on it; flip the sign so dues read as positive.
  const cardDues = round2(-sumMoney(cards.map((row) => row.balance)));
  return {
    inAccounts,
    cardDues,
    net: round2(inAccounts - cardDues),
    hasCards: cards.length > 0,
    // −0.004 rounds to 0, so paise noise never triggers the hint.
    belowZero: holdings.filter((row) => round2(row.balance) < 0).length,
  };
}
