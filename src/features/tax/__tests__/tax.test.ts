import type { Transaction } from '@/features/expenses/types';
import { financialYear, shiftFinancialYear, suggestTaxSection, taxReminder, taxSummary } from '../tax';

function tx(id: string, overrides: Partial<Transaction>): Transaction {
  return {
    id,
    kind: 'expense',
    title: id,
    amount: 0,
    category: 'investment',
    date: '2026-06-01',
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

describe('financialYear', () => {
  it('runs April to March', () => {
    expect(financialYear('2026-12-24')).toEqual({ label: '2026-27', start: '2026-04-01', end: '2027-03-31' });
    expect(financialYear('2027-03-31').label).toBe('2026-27');
    expect(financialYear('2027-04-01').label).toBe('2027-28');
    expect(financialYear('2099-05-01').label).toBe('2099-00');
    expect(shiftFinancialYear(financialYear('2026-12-24'), -1).label).toBe('2025-26');
  });
});

describe('suggestTaxSection', () => {
  it('reads the usual names, NPS before the 80C list', () => {
    expect(suggestTaxSection('PPF deposit')).toBe('80C');
    expect(suggestTaxSection('LIC premium')).toBe('80C');
    expect(suggestTaxSection('Axis ELSS SIP')).toBe('80C');
    expect(suggestTaxSection('Kids tuition fee')).toBe('80C');
    expect(suggestTaxSection('Star Health renewal')).toBe('80D');
    expect(suggestTaxSection('Mediclaim')).toBe('80D');
    expect(suggestTaxSection('NPS tier 1')).toBe('80CCD1B');
    expect(suggestTaxSection('Swiggy')).toBeNull();
    expect(suggestTaxSection('Public library')).toBeNull(); // "lic" inside a word is not LIC
  });
});

describe('taxSummary', () => {
  const year = financialYear('2026-12-24');
  const entries = [
    tx('ppf', { title: 'PPF', amount: 60000, taxSection: '80C', date: '2026-05-10' }),
    tx('elss', { title: 'ELSS', amount: 50000, taxSection: '80C', date: '2026-11-02' }),
    tx('old', { title: 'PPF', amount: 90000, taxSection: '80C', date: '2026-03-20' }), // last year
    tx('health', { title: 'Health policy', amount: 30000, taxSection: '80D', category: 'health' }),
    tx('lic', { title: 'LIC premium', amount: 12000, category: 'bills', date: '2026-08-01' }), // untagged
    tx('salary', { kind: 'income', title: 'NPS employer', amount: 5000, category: 'salary' }), // income: no
  ];

  it('fills each section from this year’s tagged entries, capped at its limit', () => {
    const summary = taxSummary(entries, year, '2026-12-24');
    expect(summary.sections.map((s) => [s.section, s.total, s.room, s.percent])).toEqual([
      ['80C', 110000, 40000, 73],
      ['80D', 30000, 0, 100],
      ['80CCD1B', 0, 50000, 0],
    ]);
    expect(summary.daysLeft).toBe(97);
  });

  it('suggests untagged spending whose name looks tax-saving', () => {
    const summary = taxSummary(entries, year, '2026-12-24');
    expect(summary.suggestions.map((s) => [s.transaction.id, s.section])).toEqual([['lic', '80C']]);
  });

  it('has no days left for a past year', () => {
    expect(taxSummary(entries, shiftFinancialYear(year, -1), '2026-12-24').daysLeft).toBeNull();
  });

  it('nudges on 1 March while 80C has room', () => {
    expect(taxReminder(taxSummary(entries, year, '2026-12-24'), '2026-12-24')).toEqual({
      date: '2027-03-01',
      room: 40000,
    });
    const full = [...entries, tx('more', { amount: 40000, taxSection: '80C', date: '2026-12-01' })];
    expect(taxReminder(taxSummary(full, year, '2026-12-24'), '2026-12-24')).toBeNull();
    expect(taxReminder(taxSummary(entries, year, '2027-03-02'), '2027-03-02')).toBeNull();
  });
});
