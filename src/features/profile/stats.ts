/**
 * The numbers on the Profile screen, PURE (lesson 27). Tested in
 * __tests__/stats.test.ts; `selectProfileStats` wraps it in a memoized selector.
 *
 * Deliberately tiny: Profile is a summary of what the other features already
 * hold, so it counts and finds the oldest date, nothing more.
 */
export interface ProfileStats {
  /** every entry: expenses, income and transfers */
  transactions: number;
  accounts: number;
  /** goals not closed */
  activeGoals: number;
  /** "YYYY-MM" of the oldest entry, or null before the first one */
  trackingSince: string | null;
}

export function summarizeProfile(
  transactions: readonly { date: string }[],
  accounts: readonly unknown[],
  goals: readonly { closed: boolean }[],
): ProfileStats {
  // ISO dates compare correctly as strings, so the smallest one is the oldest.
  let oldest: string | null = null;
  for (const item of transactions) if (oldest === null || item.date < oldest) oldest = item.date;
  return {
    transactions: transactions.length,
    accounts: accounts.length,
    activeGoals: goals.filter((goal) => !goal.closed).length,
    trackingSince: oldest ? oldest.slice(0, 7) : null,
  };
}
