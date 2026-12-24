/**
 * The words and tint of a card bill's state (lesson 41), shared by the card
 * screen, the Accounts rows and Home so all three say the same thing:
 * "due in 3 days" in peach, "due in 8 days" in sand, "Paid" in mint.
 */
import type { Strings } from '@/i18n';
import type { TintName } from '@/theme';
import type { CardBill } from '../cardCycle';

export function billState(t: Strings, bill: CardBill): { label: string; tint: TintName } {
  switch (bill.status) {
    case 'overdue':
      return { label: t.cards.overdue(-bill.daysLeft), tint: 'peach' };
    case 'due':
      return { label: t.cards.dueIn(bill.daysLeft), tint: bill.daysLeft <= 3 ? 'peach' : 'sand' };
    case 'paid':
      return { label: t.cards.paid, tint: 'mint' };
    default:
      return { label: t.cards.nothingDue, tint: 'mint' };
  }
}
