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
  const saved = income - spent;
  return {
    income,
    spent,
    setAside,
    left: saved - setAside,
    saved,
    savingsRate: income > 0 ? Math.round((saved / income) * 100) : null,
  };
}
