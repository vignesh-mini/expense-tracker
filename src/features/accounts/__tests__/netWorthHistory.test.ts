import type { Transaction } from '@/features/expenses/types';
import type { Loan } from '@/features/loans/types';
import { netWorthHistory, type NetWorthHistoryInput } from '../netWorthHistory';
import type { Account } from '../types';

const bank: Account = { id: 'bank', name: 'Bank', type: 'bank', openingBalance: 10000, createdAt: '', updatedAt: '' };
const card: Account = { id: 'card', name: 'Card', type: 'card', openingBalance: 0, createdAt: '', updatedAt: '' };

function tx(id: string, overrides: Partial<Transaction>): Transaction {
  return {
    id,
    kind: 'expense',
    title: id,
    amount: 0,
    category: 'food',
    date: '2026-10-01',
    note: '',
    accountId: 'bank',
    toAccountId: null,
    recurringId: null,
    loanId: null,
    goalId: null,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

const loan: Loan = {
  id: 'gold',
  direction: 'owed',
  type: 'gold',
  party: '',
  title: 'Gold loan',
  principal: 30000,
  interestRate: 0,
  emi: null,
  dueDay: null,
  startDate: '2026-11-10',
  tenureMonths: null,
  accountId: null,
  note: '',
  closed: false,
  createdAt: '',
  updatedAt: '',
};

const transactions = [
  tx('salary', { kind: 'income', amount: 50000, category: 'salary', date: '2026-10-01' }),
  tx('rent', { amount: 20000, date: '2026-10-05' }),
  tx('phone', { amount: 15000, date: '2026-11-20', accountId: 'card' }),
  tx('emi', { amount: 10000, date: '2026-12-05', loanId: 'gold' }),
];

const input: NetWorthHistoryInput = {
  accounts: [bank, card],
  transactions,
  loans: [loan],
  paymentsByLoan: new Map([['gold', transactions.filter((item) => item.loanId === 'gold')]]),
  today: '2026-12-24',
  months: null,
};

describe('netWorthHistory', () => {
  it('works out each month end from the entries, starting at the first entry', () => {
    const points = netWorthHistory(input);
    expect(points.map((p) => [p.month, p.date, p.accounts, p.owed, p.netWorth, p.change])).toEqual([
      // 10,000 + 50,000 − 20,000
      ['2026-10', '2026-10-31', 40000, 0, 40000, null],
      // the card owes 15,000 and the gold loan 30,000 since the 10th
      ['2026-11', '2026-11-30', 25000, 30000, -5000, -45000],
      // the EMI leaves the bank AND lowers the loan: net worth does not move; dated today
      ['2026-12', '2026-12-24', 15000, 20000, -5000, 0],
    ]);
  });

  it('limits the months shown', () => {
    expect(netWorthHistory({ ...input, months: 2 }).map((p) => p.month)).toEqual(['2026-11', '2026-12']);
  });

  it('counts money lent as an asset and accrues interest to each date', () => {
    const lent: Loan = {
      ...loan,
      id: 'lent',
      direction: 'lent',
      principal: 10000,
      interestRate: 36.5,
      startDate: '2026-12-14',
    };
    const [point] = netWorthHistory({ ...input, loans: [lent], paymentsByLoan: new Map(), months: 1 });
    expect(point.lent).toBe(10100); // 10 days at 0.1% a day
  });

  it('leaves closed loans out, like Home does', () => {
    const points = netWorthHistory({ ...input, loans: [{ ...loan, closed: true }] });
    expect(points.map((p) => p.owed)).toEqual([0, 0, 0]);
  });

  it('is empty without any entries or accounts', () => {
    expect(netWorthHistory({ ...input, transactions: [], loans: [] })).toEqual([]);
    expect(netWorthHistory({ ...input, accounts: [], loans: [] })).toEqual([]);
  });
});
