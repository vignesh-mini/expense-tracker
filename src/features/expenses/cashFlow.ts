/**
 * Cash flow arithmetic, PURE (lesson 21): income in, living expenses out,
 * money set aside, and what is left. Tested in cashFlow.test.ts.
 *
 *   saved = income - spent = setAside + left
 *
 * "Saved" is everything that did not go to living expenses, whether it was
 * moved into a SIP on purpose or simply never left the account. The savings
 * rate is saved / income, the number personal-finance advice is written in.
 */
import { round2 } from '@/utils/money';

export interface CashFlow {
  income: number;
  /** living expenses: every expense except the set-aside categories */
  spent: number;
  /** savings + investment expenses: still yours, just out of reach */
  setAside: number;
  /** income - spent - setAside; negative when the month ran on reserves */
  left: number;
  /** income - spent; what did not go to living expenses */
  saved: number;
  /** saved / income as 0-100, or null when there was no income to measure against */
  savingsRate: number | null;
}

export function toCashFlow(income: number, spent: number, setAside: number): CashFlow {
  // Rounded to paise (audit M4): 100 - 8.21 is 91.78999999999999 in binary floats, and a month
  // that balanced exactly would otherwise show "left" as a negative crumb.
  const saved = round2(income - spent);
  return {
    income,
    spent,
    setAside,
    left: round2(saved - setAside),
    saved,
    savingsRate: income > 0 ? Math.round((saved / income) * 100) : null,
  };
}

/** The three segments of the cash-flow bar, as whole percentages of income. */
export interface FlowBar {
  spent: number;
  setAside: number;
  left: number;
}

/**
 * Bar widths (Fresh Light spec 10.2): Spent and Set aside are each
 * round(amount / income * 100); Left fills whatever remains, so the bar always
 * adds up to exactly 100. Overspending clamps instead of overflowing: Spent
 * takes the whole bar and the others shrink to 0. No income -> null (the
 * screen draws an empty grey bar).
 */
export function toFlowBar(flow: Pick<CashFlow, 'income' | 'spent' | 'setAside'>): FlowBar | null {
  if (flow.income <= 0) return null;
  const pct = (value: number) => Math.round((Math.max(0, value) / flow.income) * 100);
  const spent = Math.min(pct(flow.spent), 100);
  const setAside = Math.min(pct(flow.setAside), 100 - spent);
  return { spent, setAside, left: 100 - spent - setAside };
}
