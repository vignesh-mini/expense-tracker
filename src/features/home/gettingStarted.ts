/**
 * The first-run checklist, pure (release audit, the first-time-user list).
 * A fresh ledger needs three things before the app has anything to show: an
 * account, one transaction and a monthly cap. Nothing is STORED about the
 * checklist: each step is "done" when the data that it creates exists, so the
 * card appears on a new ledger, ticks itself as the user goes and disappears
 * on its own, with no flag to reset on a ledger switch or a restore. The
 * screen passes counts it already has from selectors; this module only
 * decides what to say.
 */

export type GettingStartedKey = 'account' | 'expense' | 'budget';

export interface GettingStartedStep {
  key: GettingStartedKey;
  title: string;
  done: boolean;
}

export interface GettingStartedInput {
  accounts: number;
  transactions: number;
  hasBudget: boolean;
}

/** The three steps, in the order a first-time user should take them. */
export function gettingStartedSteps({ accounts, transactions, hasBudget }: GettingStartedInput): GettingStartedStep[] {
  return [
    { key: 'account', title: 'Add an account', done: accounts > 0 },
    { key: 'expense', title: 'Log an expense', done: transactions > 0 },
    { key: 'budget', title: 'Set a monthly budget', done: hasBudget },
  ];
}

/** True while at least one step is still open: the card shows only then. */
export function isGettingStarted(steps: readonly GettingStartedStep[]): boolean {
  return steps.some((step) => !step.done);
}

/** "1 of 3 done": the card's caption. */
export function describeProgress(steps: readonly GettingStartedStep[]): string {
  return `${steps.filter((step) => step.done).length} of ${steps.length} done`;
}
