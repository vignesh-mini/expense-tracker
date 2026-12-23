import type { Transaction } from '@/features/expenses/types';
import { csvEscape, csvFileName, toCsv } from '../csv';

const names = {
  accounts: { a1: 'Kotak' },
  categories: { food: 'Food & drinks', investment: 'Investment' },
  loans: {},
  goals: { g1: 'MF Corpus' },
};

function tx(overrides: Partial<Transaction>): Transaction {
  return {
    id: 't1',
    kind: 'expense',
    title: 'Lunch',
    amount: 120,
    category: 'food',
    date: '2026-12-01',
    note: '',
    accountId: 'a1',
    toAccountId: null,
    recurringId: null,
    loanId: null,
    goalId: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '',
    ...overrides,
  };
}

describe('csvEscape', () => {
  it('quotes only when needed and doubles inner quotes', () => {
    expect(csvEscape('Milk')).toBe('Milk');
    expect(csvEscape('Hotel, tiffin')).toBe('"Hotel, tiffin"');
    expect(csvEscape('He said "hi"')).toBe('"He said ""hi"""');
    expect(csvEscape('two\nlines')).toBe('"two\nlines"');
  });
});

describe('toCsv', () => {
  it('writes a BOM, a header, one CRLF row per transaction in date order, with names not ids', () => {
    const csv = toCsv(
      [
        tx({
          id: 't2',
          title: 'SIP',
          amount: 8000,
          category: 'investment',
          date: '2026-12-05',
          goalId: 'g1',
          recurringId: 'r1',
        }),
        tx({}),
      ],
      names,
    );
    const lines = csv.split('\r\n');
    // '﻿' is the byte order mark Excel needs to read the file as UTF-8.
    expect(lines[0]).toBe(
      '﻿date,kind,title,amount,category,account,to_account,note,recurring,loan,goal,your_share,split_with',
    );
    expect(lines[1]).toBe('2026-12-01,expense,Lunch,120.00,Food & drinks,Kotak,,,,,,,');
    expect(lines[2]).toBe('2026-12-05,expense,SIP,8000.00,Investment,Kotak,,,yes,,MF Corpus,,');
    expect(lines[3]).toBe('');
  });

  it('falls back to the raw id when a name is unknown', () => {
    const csv = toCsv([tx({ accountId: 'gone', category: 'custom-1' })], names);
    expect(csv.split('\r\n')[1]).toContain(',custom-1,gone,');
  });
});

describe('toCsv, split bills (lesson 38)', () => {
  it('keeps the whole bill in amount and adds your share and who it was split with', () => {
    const dinner = tx({
      title: 'Dinner',
      amount: 1200,
      split: [
        { name: 'Arun', amount: 300 },
        { name: 'Priya', amount: 300 },
      ],
    });
    const back = tx({
      id: 't3',
      kind: 'income',
      title: 'Arun paid back',
      amount: 300,
      category: 'settlement',
      settledWith: 'Arun',
    });
    const lines = toCsv([dinner, back], names).split('\r\n');
    expect(lines[1]).toBe(
      '2026-12-01,expense,Dinner,1200.00,Food & drinks,Kotak,,,,,,600.00,Arun 300.00; Priya 300.00',
    );
    expect(lines[2]).toBe('2026-12-01,income,Arun paid back,300.00,settlement,Kotak,,,,,,,Arun');
  });
});

describe('csvFileName', () => {
  it('keeps only safe characters', () => {
    expect(csvFileName('2026-12')).toBe('kaasuplan-2026-12.csv');
    expect(csvFileName('all /x')).toBe('kaasuplan-allx.csv');
  });
});
