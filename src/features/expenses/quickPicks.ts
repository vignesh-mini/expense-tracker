/**
 * Quick picks on the Add form (lesson 39), PURE: tested in
 * __tests__/quickPicks.test.ts.
 *
 * Tracking fails when entering is slow, not when features are missing. Most
 * of what people log repeats: tea ₹20, petrol ₹500, the same auto fare. So the
 * form offers the entries you make OFTEN as one-tap chips that fill in the
 * name, amount, category and account; you still pick the day and press Save.
 *
 * Nothing is stored: the picks are derived from your own history every time,
 * so a habit that changes (petrol now ₹600) shows up by itself and an old one
 * fades out of the window.
 *
 * What counts as "the same entry": same kind, same name (ignoring case and
 * spaces), same category, same amount. Left out on purpose:
 *   - entries made by a recurring rule (Home already reminds you of those)
 *   - loan payments, goal contributions, split bills and pay-backs, which carry
 *     links a one-tap copy would get wrong
 *   - transfers (the form's two-account case is rarely a habit)
 */
import { personKey } from '@/features/splits/split';
import { addDays } from '@/features/recurring/schedule';
import type { ExpenseCategory, Transaction, TransactionKind } from './types';

/** How far back a habit counts, and how often it must happen in that window. */
export const PICK_WINDOW_DAYS = 90;
export const PICK_MIN_COUNT = 2;
export const PICK_LIMIT = 6;

export interface QuickPick {
  key: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  /** the account used the LAST time */
  accountId: string | null;
  count: number;
  lastDate: string;
}

const isPlain = (item: Transaction) =>
  !item.recurringId && !item.loanId && !item.goalId && !item.split?.length && !item.settledWith;

export function quickPicks(
  transactions: readonly Transaction[],
  kind: Extract<TransactionKind, 'expense' | 'income'>,
  today: string,
  limit = PICK_LIMIT,
): QuickPick[] {
  const from = addDays(today, -PICK_WINDOW_DAYS);
  const picks = new Map<string, QuickPick>();

  for (const item of transactions) {
    if (item.kind !== kind || !isPlain(item) || item.date < from || item.date > today) continue;
    const name = personKey(item.title); // the same "trim, collapse spaces, lower-case" rule
    if (!name) continue;
    const key = `${name}|${item.category}|${item.amount}`;
    const pick = picks.get(key);
    if (!pick) {
      picks.set(key, {
        key,
        title: item.title.trim(),
        amount: item.amount,
        category: item.category,
        accountId: item.accountId,
        count: 1,
        lastDate: item.date,
      });
    } else {
      pick.count += 1;
      // The latest spelling and account win: that is what the user does NOW.
      if (item.date >= pick.lastDate) {
        pick.lastDate = item.date;
        pick.title = item.title.trim();
        pick.accountId = item.accountId;
      }
    }
  }

  return [...picks.values()]
    .filter((pick) => pick.count >= PICK_MIN_COUNT)
    .sort((a, b) => b.count - a.count || b.lastDate.localeCompare(a.lastDate) || a.title.localeCompare(b.title))
    .slice(0, limit);
}
