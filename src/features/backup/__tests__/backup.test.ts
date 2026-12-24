import type { Transaction } from '@/features/expenses/types';
import { backupFileName, buildBackup, parseBackup, planRestore, serializeBackup, type BackupData } from '../backup';

const transaction: Transaction = {
  id: 't1',
  kind: 'expense',
  title: 'Milk',
  amount: 69,
  category: 'groceries',
  date: '2026-12-05',
  note: '',
  accountId: 'a1',
  toAccountId: null,
  recurringId: null,
  loanId: null,
  goalId: null,
  createdAt: '2026-12-05T10:00:00.000Z',
  updatedAt: '2026-12-05T10:00:00.000Z',
};

const data: BackupData = {
  transactions: [transaction],
  accounts: [],
  recurring: [],
  loans: [],
  goals: [],
  holdings: [],
  categories: [],
  hiddenCategories: ['petrol'],
  budget: { monthlyLimit: 30000, categoryLimits: { food: 5000 } },
};

describe('buildBackup / serializeBackup / parseBackup', () => {
  it('round-trips through JSON', () => {
    const backup = buildBackup(data, '2026-12-14T09:00:00.000Z');
    const outcome = parseBackup(serializeBackup(backup));
    expect(outcome).toEqual({ ok: true, backup, warnings: [] });
    expect(backupFileName(backup.exportedAt)).toBe('kaasuplan-backup-2026-12-14.json');
  });

  it('reads a file from before hidden categories existed as "nothing hidden"', () => {
    const { hiddenCategories: _dropped, ...older } = data;
    const outcome = parseBackup(JSON.stringify({ app: 'kanaku-vazhaku', version: 1, exportedAt: '', data: older }));
    expect(outcome.ok && outcome.backup.data.hiddenCategories).toEqual([]);
  });

  it('reads a file from before investments (lesson 54) as "no holdings", but still refuses a missing goals list', () => {
    const { holdings: _dropped, ...older } = data;
    const outcome = parseBackup(JSON.stringify(buildBackup(older as typeof data, '')));
    expect(outcome.ok && outcome.backup.data.holdings).toEqual([]);
    const { goals: _gone, ...broken } = data;
    expect(parseBackup(JSON.stringify(buildBackup(broken as typeof data, ''))).ok).toBe(false);
  });

  it('refuses files that are not ours, or from the future', () => {
    expect(parseBackup('{')).toMatchObject({ ok: false, reason: 'This is not a JSON file.' });
    expect(parseBackup('{"app":"other"}')).toMatchObject({ ok: false });
    const future = serializeBackup({ ...buildBackup(data, ''), version: 99 });
    expect(parseBackup(future)).toMatchObject({ ok: false, reason: expect.stringContaining('newer version') });
    expect(parseBackup(JSON.stringify({ app: 'kanaku-vazhaku', version: 1, data: { budget: {} } }))).toMatchObject({
      ok: false,
    });
  });

  it('drops unreadable records and says so, instead of failing the whole file', () => {
    const raw = buildBackup(data, '');
    const text = JSON.stringify({
      ...raw,
      data: { ...raw.data, transactions: [transaction, { id: 'bad' }, { amount: 5 }] },
    });
    const outcome = parseBackup(text);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.backup.data.transactions).toHaveLength(1);
    expect(outcome.warnings).toEqual(['2 of 3 transactions could not be read and will be skipped.']);
  });
});

describe('planRestore', () => {
  it('counts adds and replacements by id, plus one for the budget document', () => {
    const backup = buildBackup(
      { ...data, transactions: [transaction, { ...transaction, id: 't2' }], accounts: [{ id: 'a1' } as never] },
      '',
    );
    const plan = planRestore(backup, {
      transactions: ['t1'],
      accounts: [],
      recurring: [],
      loans: [],
      goals: [],
      holdings: [],
      categories: [],
    });
    expect(plan.lines.find((line) => line.key === 'transactions')).toMatchObject({ add: 1, replace: 1 });
    expect(plan.lines.find((line) => line.key === 'accounts')).toMatchObject({ add: 1, replace: 0 });
    expect(plan.total).toBe(4);
  });
});
