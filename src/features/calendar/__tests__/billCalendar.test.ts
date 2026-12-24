import { cardCycle } from '@/features/accounts/cardCycle';
import type { Account } from '@/features/accounts/types';
import type { Transaction } from '@/features/expenses/types';
import { summarizeGoal } from '@/features/goals/math';
import type { Goal } from '@/features/goals/types';
import { summarizeLoan } from '@/features/loans/math';
import type { Loan } from '@/features/loans/types';
import type { RecurringRule } from '@/features/recurring/types';
import { billCalendar, calendarTotals, monthGrid, type BillCalendarInput } from '../billCalendar';

const TODAY = '2026-12-10';

function tx(id: string, overrides: Partial<Transaction>): Transaction {
  return {
    id,
    kind: 'expense',
    title: id,
    amount: 0,
    category: 'bills',
    date: '2026-12-01',
    note: '',
    accountId: null,
    toAccountId: null,
    recurringId: null,
    loanId: null,
    goalId: null,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

function rule(id: string, overrides: Partial<RecurringRule>): RecurringRule {
  return {
    id,
    kind: 'expense',
    title: id,
    amount: 1000,
    category: 'bills',
    note: '',
    accountId: null,
    toAccountId: null,
    frequency: 'monthly',
    startDate: '2026-01-05',
    endDate: null,
    remindDaysBefore: 1,
    paused: false,
    mode: 'auto',
    loanId: null,
    goalId: null,
    lastGeneratedDate: null,
    lastReminderDate: null,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

const empty: BillCalendarInput = {
  month: '2026-12',
  today: TODAY,
  rules: [],
  transactions: [],
  loans: [],
  cards: [],
  goals: [],
  repeats: [],
};

describe('billCalendar', () => {
  it('places every due date of a rule in the month, done once entered', () => {
    const rent = rule('rent', { title: 'Rent', amount: 12000, startDate: '2026-01-05' });
    const milk = rule('milk', {
      title: 'Milk',
      amount: 300,
      frequency: 'weekly',
      startDate: '2026-12-02',
      mode: 'manual',
    });
    const salary = rule('salary', { kind: 'income', title: 'Salary', amount: 50000, startDate: '2026-01-28' });
    const events = billCalendar({
      ...empty,
      rules: [rent, milk, salary, rule('old', { paused: true })],
      transactions: [tx('r', { recurringId: 'rent', date: '2026-12-05' })],
    });
    expect(events.map((e) => [e.date, e.title, e.status])).toEqual([
      ['2026-12-02', 'Milk', 'overdue'],
      ['2026-12-05', 'Rent', 'done'],
      ['2026-12-09', 'Milk', 'overdue'],
      ['2026-12-16', 'Milk', 'due'],
      ['2026-12-23', 'Milk', 'due'],
      ['2026-12-28', 'Salary', 'due'],
      ['2026-12-30', 'Milk', 'due'],
    ]);
    expect(events.find((e) => e.title === 'Salary')?.direction).toBe('in');
    expect(events.find((e) => e.title === 'Milk')?.manual).toBe(true);
  });

  it('shows a loan EMI only when no rule pays it, done once a payment is in the month', () => {
    const loan: Loan = {
      id: 'gold',
      direction: 'owed',
      type: 'gold',
      party: '',
      title: 'Gold loan',
      principal: 100000,
      interestRate: 0,
      emi: 11500,
      dueDay: 5,
      startDate: '2026-10-05',
      tenureMonths: 9,
      accountId: null,
      note: '',
      closed: false,
      createdAt: '',
      updatedAt: '',
    };
    const payment = tx('emi', { loanId: 'gold', amount: 11500, date: '2026-12-04' });
    const summary = summarizeLoan(loan, [payment], TODAY);
    expect(billCalendar({ ...empty, loans: [summary], transactions: [payment] })).toMatchObject([
      { date: '2026-12-05', source: 'loan', amount: 11500, status: 'done' },
    ]);
    const withRule = billCalendar({ ...empty, loans: [summary], rules: [rule('emi', { loanId: 'gold' })] });
    expect(withRule.map((e) => e.source)).toEqual(['rule']);
  });

  it("shows a card's statement due and the next bill as an estimate", () => {
    const card: Account = {
      id: 'hdfc',
      name: 'HDFC',
      type: 'card',
      openingBalance: 0,
      statementDay: 25,
      dueDay: 14,
      createdAt: '',
      updatedAt: '',
    };
    const spends = [
      tx('a', { accountId: 'hdfc', amount: 5000, date: '2026-11-20' }),
      tx('b', { accountId: 'hdfc', amount: 2500, date: '2026-11-28' }),
    ];
    const december = billCalendar({ ...empty, cards: [cardCycle(card, spends, TODAY)] });
    expect(december).toMatchObject([{ date: '2026-12-14', source: 'card', amount: 5000, status: 'due' }]);
    // The open cycle (from 26 Nov) closes on 25 Dec and is due 14 Jan: an estimate in January.
    const january = billCalendar({ ...empty, month: '2027-01', cards: [cardCycle(card, spends, TODAY)] });
    expect(january).toMatchObject([{ date: '2027-01-14', amount: 2500, status: 'expected' }]);
  });

  it('puts a sinking fund on its due date and a likely subscription as expected', () => {
    const fund: Goal = {
      id: 'ins',
      title: 'Car insurance',
      targetAmount: 12000,
      targetDate: '2026-12-20',
      startingAmount: 12000,
      icon: 'car-outline',
      color: '#0B8A5F',
      note: '',
      closed: false,
      repeatYearly: true,
      createdAt: '',
      updatedAt: '',
    };
    const events = billCalendar({
      ...empty,
      goals: [summarizeGoal(fund, [], TODAY)],
      repeats: [
        {
          key: 'netflix|monthly',
          title: 'Netflix',
          amount: 649,
          category: 'entertainment',
          accountId: null,
          frequency: 'monthly',
          count: 3,
          lastDate: '2026-11-12',
          nextDate: '2026-12-12',
          yearlyCost: 7788,
        },
      ],
    });
    expect(events.map((e) => [e.date, e.source, e.status])).toEqual([
      ['2026-12-12', 'subscription', 'expected'],
      ['2026-12-20', 'fund', 'done'], // the fund is ready
    ]);
  });
});

describe('calendarTotals', () => {
  it('adds what goes out, what is still to pay and the next seven days, leaving income out', () => {
    const events = billCalendar({
      ...empty,
      rules: [
        rule('rent', { amount: 12000, startDate: '2026-01-05' }), // overdue
        rule('net', { amount: 800, startDate: '2026-01-15' }), // due within 7 days
        rule('gym', { amount: 1500, startDate: '2026-01-28' }), // later
        rule('salary', { kind: 'income', amount: 50000, startDate: '2026-01-01' }),
      ],
    });
    expect(calendarTotals(events, TODAY)).toEqual({ out: 14300, stillToPay: 14300, nextSevenDays: 12800 });
  });
});

describe('monthGrid', () => {
  it('starts on Sunday and pads both ends', () => {
    const weeks = monthGrid('2026-12'); // 1 Dec 2026 is a Tuesday
    expect(weeks[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(weeks).toHaveLength(5);
    expect(weeks[4]).toEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null]);
  });
});
