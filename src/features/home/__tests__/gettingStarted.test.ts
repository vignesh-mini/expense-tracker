import { describeProgress, gettingStartedSteps, isGettingStarted } from '../gettingStarted';

describe('gettingStartedSteps', () => {
  it('ticks each step off the data that step creates', () => {
    const steps = gettingStartedSteps({ accounts: 1, transactions: 0, hasBudget: false });
    expect(steps.map((step) => [step.key, step.done])).toEqual([
      ['account', true],
      ['expense', false],
      ['budget', false],
    ]);
    expect(describeProgress(steps)).toBe('1 of 3 done');
  });

  it('shows the card on a fresh ledger and hides it once every step is done', () => {
    expect(isGettingStarted(gettingStartedSteps({ accounts: 0, transactions: 0, hasBudget: false }))).toBe(true);
    expect(isGettingStarted(gettingStartedSteps({ accounts: 2, transactions: 10, hasBudget: false }))).toBe(true);
    expect(isGettingStarted(gettingStartedSteps({ accounts: 2, transactions: 10, hasBudget: true }))).toBe(false);
  });

  it('keeps the steps in the order a first-time user should take them', () => {
    const steps = gettingStartedSteps({ accounts: 0, transactions: 5, hasBudget: true });
    expect(steps.map((step) => step.title)).toEqual(['Add an account', 'Log an expense', 'Set a monthly budget']);
    expect(describeProgress(steps)).toBe('2 of 3 done');
  });
});
