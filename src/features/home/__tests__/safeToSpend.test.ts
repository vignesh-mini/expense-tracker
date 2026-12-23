import type { RecurringRule } from '@/features/recurring/types';
import { transaction } from '@/test-utils/render';
import { FORECAST_FROM_DAY, safeToSpend, type SafeToSpendInput } from '../safeToSpend';

function rule(overrides: Partial<RecurringRule>): RecurringRule {
  return {
    id: 'rent',
    kind: 'expense',
    title: 'Rent',
    amount: 12000,
    category: 'bills',
    note: '',
    accountId: null,
    toAccountId: null,
    frequency: 'monthly',
    startDate: '2026-01-28',
    endDate: null,
    remindDaysBefore: 2,
    paused: false,
    mode: 'manual',
    loanId: null,
    goalId: null,
    lastGeneratedDate: null,
    lastReminderDate: null,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

// 23 December 2026: day 23 of 31, so 9 days are left counting today.
const TODAY = '2026-12-23';
const groceries = transaction({ id: 'groceries', amount: 10000, date: '2026-12-05' });
const lunch = transaction({ id: 'lunch', amount: 2000, date: TODAY });

function input(overrides: Partial<SafeToSpendInput> = {}): SafeToSpendInput {
  const spending = overrides.spending ?? [groceries, lunch];
  return {
    today: TODAY,
    monthlyLimit: 30000,
    spending,
    income: 0,
    setAside: 0,
    rules: [rule({})],
    transactions: spending,
    ...overrides,
  };
}

describe('safeToSpend, budget basis', () => {
  it('splits what is left after bills over the days left, and takes today from today', () => {
    const result = safeToSpend(input())!;
    expect(result.basis).toBe('budget');
    expect(result.bills).toBe(12000); // rent on the 28th is already spoken for
    expect(result.daysLeft).toBe(9);
    // (30000 − 10000 spent before today − 12000 rent) / 9 days = 888.9, rounded down
    expect(result.perDay).toBe(888);
    expect(result.leftToday).toBe(888 - 2000); // lunch went over today's share
    expect(result.available).toBe(30000 - 12000 - 12000);
  });

  it('stops counting a bill once it is entered, and leaves it out of the everyday pace', () => {
    const rent = transaction({
      id: 'paid-rent',
      amount: 12000,
      category: 'bills',
      date: '2026-12-20',
      recurringId: 'rent',
    });
    const spending = [groceries, lunch, rent];
    const result = safeToSpend(input({ spending, transactions: spending }))!;
    expect(result.bills).toBe(0);
    expect(result.spent).toBe(24000);
    // pace = 12000 everyday over 23 days, for the 8 days after today
    expect(result.forecast!.projected).toBe(Math.round(24000 + (12000 / 23) * 8));
  });

  it('ignores paused rules, transfers and rules whose due date is next month', () => {
    const rules = [
      rule({ id: 'gym', paused: true, amount: 1500 }),
      rule({ id: 'move', kind: 'transfer', amount: 5000 }),
      rule({ id: 'insurance', frequency: 'yearly', startDate: '2026-03-10', amount: 9000 }),
    ];
    expect(safeToSpend(input({ rules }))!.bills).toBe(0);
  });

  it('forecasts the month end against the budget', () => {
    const result = safeToSpend(input())!;
    const projected = Math.round(12000 + 12000 + (12000 / 23) * 8); // whole rupees: an estimate
    expect(result.forecast).toEqual({ projected, margin: 30000 - projected });
  });

  it('has no forecast in the first days, when one purchase would look like a habit', () => {
    const today = `2026-12-0${FORECAST_FROM_DAY - 1}`;
    const spending = [transaction({ id: 'tv', amount: 40000, date: today })];
    expect(safeToSpend(input({ today, spending, transactions: spending }))!.forecast).toBeNull();
  });

  it('never offers a negative share once the month is overspent', () => {
    const spending = [transaction({ id: 'phone', amount: 50000, date: '2026-12-02' })];
    const result = safeToSpend(input({ spending, transactions: spending }))!;
    expect(result.perDay).toBe(0);
    expect(result.available).toBe(30000 - 50000 - 12000);
  });
});

describe('safeToSpend, income basis', () => {
  it('uses income minus what is set aside, including savings still due', () => {
    const sip = rule({ id: 'sip', category: 'investment', amount: 3000, startDate: '2026-01-25' });
    const result = safeToSpend(input({ monthlyLimit: null, income: 50000, setAside: 5000, rules: [rule({}), sip] }))!;
    expect(result.basis).toBe('income');
    expect(result.base).toBe(50000 - 5000 - 3000);
    expect(result.bills).toBe(12000); // the SIP is set aside, not a living bill
  });

  it('counts salary that is still expected this month', () => {
    const salary = rule({ id: 'salary', kind: 'income', category: 'salary', amount: 60000, startDate: '2026-01-31' });
    expect(safeToSpend(input({ monthlyLimit: null, rules: [salary] }))!.base).toBe(60000);
  });

  it('has nothing to say without a budget or any income', () => {
    expect(safeToSpend(input({ monthlyLimit: null }))).toBeNull();
  });
});
