/**
 * Quick add by text (lesson 51), PURE: one typed line in, an entry out.
 * Tested in __tests__/quickAdd.test.ts.
 *
 *   tea 20 cash            → expense, "tea", ₹20, Food (learned or guessed), the Cash account, today
 *   petrol 500 bob         → the account whose name starts with "bob" (BOBCARD)
 *   +50000 salary kotak    → income (the +), into Kotak
 *   lunch 250 yesterday    → yesterday ("nethu" works too)
 *   rent 12k 1823          → ₹12,000 from the account ending 1823
 *
 * Every word is tried as, in order: the amount (the first number, "12k" and
 * "1.5k" allowed, "₹" and commas ignored), a day word, an account; whatever is
 * left is the name. The category is what you chose the LAST time you used the
 * same name (like quick picks, lesson 39), else the keyword guesser (lesson 14).
 *
 * Nothing here saves: the Home bar shows what it understood and you tap Save.
 */
import type { Account } from '@/features/accounts/types';
import { addDays } from '@/features/recurring/schedule';
import { personKey } from '@/features/splits/split';
import { guessCategory, type CategoryHint } from './categorize';
import type { ExpenseCategory, Transaction, TransactionKind } from './types';

export interface QuickAddResult {
  kind: Extract<TransactionKind, 'expense' | 'income'>;
  title: string;
  amount: number;
  category: ExpenseCategory;
  accountId: string | null;
  date: string;
}

export interface QuickAddContext {
  accounts: readonly Account[];
  /** newest first: the latest category used for a name wins */
  transactions: readonly Transaction[];
  customHints?: CategoryHint[];
  today: string;
}

const YESTERDAY = new Set(['yesterday', 'yday', 'nethu', 'netru']);
const TODAY = new Set(['today', 'inniku', 'indru']);
/** Words that name an account TYPE; used only when exactly one account has that type. */
const TYPE_WORDS: Record<string, Account['type']> = {
  cash: 'cash',
  upi: 'wallet',
  gpay: 'wallet',
  phonepe: 'wallet',
  card: 'card',
};

/** "20", "₹1,250", "12k", "1.5k", "+500" → the amount, or null. */
function readAmount(word: string): number | null {
  const match = word.replace(/[₹,]/g, '').match(/^\+?(\d+(?:\.\d{1,2})?)(k)?$/i);
  if (!match) return null;
  const value = Number(match[1]) * (match[2] ? 1000 : 1);
  return value > 0 ? Math.round(value * 100) / 100 : null;
}

/** The one account a word names: by last digits, by the start of its name's first word, or by a type word. */
function readAccount(word: string, accounts: readonly Account[]): Account | null {
  const key = word.toLowerCase();
  if (/^\d{3,6}$/.test(key)) {
    const byDigits = accounts.filter((account) => account.lastDigits && account.lastDigits === key);
    return byDigits.length === 1 ? byDigits[0] : null;
  }
  if (key.length < 3 && !TYPE_WORDS[key]) return null; // "a", "to": too short to mean an account
  // Only the FIRST word of the name: "bank charges" must not pick "Indian Bank", nor "one" "BOBCARD One".
  const byName = accounts.filter((account) => personKey(account.name).split(' ')[0].startsWith(key));
  if (byName.length === 1) return byName[0];
  const type = TYPE_WORDS[key];
  if (type) {
    const byType = accounts.filter((account) => account.type === type);
    if (byType.length === 1) return byType[0];
  }
  return null;
}

export function parseQuickAdd(text: string, context: QuickAddContext): QuickAddResult | null {
  const words = text.trim().split(/\s+/).filter(Boolean);
  let amount: number | null = null;
  let income = text.trim().startsWith('+');
  let date = context.today;
  let account: Account | null = null;
  const name: string[] = [];

  for (const word of words) {
    const lower = word.toLowerCase();
    if (lower === '+') {
      income = true;
      continue;
    }
    const value: number | null = amount === null ? readAmount(word) : null;
    if (value !== null) {
      amount = value;
      if (word.startsWith('+')) income = true;
      continue;
    }
    if (YESTERDAY.has(lower)) {
      date = addDays(context.today, -1);
      continue;
    }
    if (TODAY.has(lower)) continue;
    const named: Account | null = account === null ? readAccount(word, context.accounts) : null;
    if (named) {
      account = named;
      continue;
    }
    name.push(word);
  }
  if (amount === null) return null;

  const kind = income ? 'income' : 'expense';
  const title = name.join(' ');
  const key = personKey(title);
  const learned = key
    ? context.transactions.find((item) => item.kind === kind && personKey(item.title) === key)?.category
    : undefined;
  return {
    kind,
    title,
    amount,
    category: learned ?? (kind === 'income' ? 'other_income' : guessCategory(title, context.customHints)),
    accountId: account?.id ?? null,
    date,
  };
}
