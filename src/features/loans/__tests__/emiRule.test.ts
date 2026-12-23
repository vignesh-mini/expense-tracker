/**
 * Lesson 35: an EMI rule's title and note are STORED text, so they are written
 * in the language in use when the rule is made (and never translated later).
 */
import { setCurrentLanguage } from '@/i18n/locale';
import { emiRuleFor } from '../emiRule';
import type { Loan } from '../types';

const loan: Loan = {
  id: 'l1',
  direction: 'owed',
  type: 'gold',
  party: 'Muthoot',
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

// The module language outlives a test; put it back so other tests stay English.
afterEach(() => setCurrentLanguage('en'));

describe('emiRuleFor', () => {
  it('names the rule in English by default', () => {
    const rule = emiRuleFor(loan, '2026-12-01');
    expect(rule.title).toBe('EMI: Gold loan');
    expect(rule.note).toBe('To Muthoot');
    expect(rule.startDate).toBe('2026-12-05');
  });

  it('names it in Tamil when the app is in Tamil', () => {
    setCurrentLanguage('ta');
    const rule = emiRuleFor({ ...loan, direction: 'lent', party: 'சுரேஷ்' }, '2026-12-01');
    expect(rule.title).toBe('திரும்பக் கட்டல்: Gold loan');
    expect(rule.note).toBe('சுரேஷ்-இடமிருந்து');
  });
});
