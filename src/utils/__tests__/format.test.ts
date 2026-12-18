import {
  daysInMonth,
  formatAmountDraft,
  formatCurrencyShort,
  formatDateShort,
  formatSignedCurrency,
  capitalizeWords,
  MINUS,
  formatRelativeTime,
  isValidISODate,
  sanitizeAmountInput,
  shiftMonth,
} from '../format';

describe('shiftMonth', () => {
  it('rolls the year over in both directions', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-06', -18)).toBe('2024-12');
  });
});

describe('daysInMonth', () => {
  it('knows February and leap years', () => {
    expect(daysInMonth('2026-02')).toBe(28);
    expect(daysInMonth('2028-02')).toBe(29);
    expect(daysInMonth('2026-12')).toBe(31);
  });
});

describe('isValidISODate', () => {
  it('rejects shapes and impossible calendar days', () => {
    expect(isValidISODate('2026-12-11')).toBe(true);
    expect(isValidISODate('2026-02-30')).toBe(false);
    expect(isValidISODate('11-12-2026')).toBe(false);
  });
});

describe('sanitizeAmountInput', () => {
  it('keeps digits and a single dot with two decimals', () => {
    expect(sanitizeAmountInput('ytut')).toBe('');
    expect(sanitizeAmountInput('12a3.4.56')).toBe('123.45');
    expect(sanitizeAmountInput('1,250')).toBe('1250');
  });
});

describe('formatRelativeTime', () => {
  const now = new Date('2026-12-11T10:00:00');

  it('describes recent times relative to now', () => {
    expect(formatRelativeTime('2026-12-11T09:59:40', now)).toBe('just now');
    expect(formatRelativeTime('2026-12-11T09:45:00', now)).toBe('15 min ago');
    expect(formatRelativeTime('2026-12-11T07:00:00', now)).toBe('3 h ago');
  });
});

describe('formatCurrencyShort', () => {
  it('uses lakh and crore above a lakh and whole rupees below', () => {
    expect(formatCurrencyShort(115505)).toBe('₹1.16L');
    expect(formatCurrencyShort(2500000)).toBe('₹25L');
    expect(formatCurrencyShort(2384495)).toBe('₹23.84L');
    expect(formatCurrencyShort(15000000)).toBe('₹1.5Cr');
    expect(formatCurrencyShort(8000)).toBe('₹8,000');
    expect(formatCurrencyShort(-250000)).toBe('-₹2.5L');
  });
});

describe('formatDateShort', () => {
  it('drops the year only for the current year', () => {
    expect(formatDateShort('2026-12-14', '2026-12-15')).toBe('14 Dec');
    expect(formatDateShort('2025-12-14', '2026-12-15')).toBe('14 Dec 2025');
  });
});

describe('formatSignedCurrency', () => {
  it('uses a true minus sign for money out and a plus for money in', () => {
    expect(formatSignedCurrency(140, 'out')).toBe(`${MINUS}₹140.00`);
    expect(formatSignedCurrency(-140, 'out')).toBe(`${MINUS}₹140.00`);
    expect(formatSignedCurrency(500, 'in')).toBe('+₹500.00');
    expect(formatSignedCurrency(500, 'none')).toBe('₹500.00');
  });
});

describe('capitalizeWords', () => {
  it('uppercases the first letter of each word and leaves the rest as typed', () => {
    expect(capitalizeWords('vignesh')).toBe('Vignesh');
    expect(capitalizeWords('vignesh murugan')).toBe('Vignesh Murugan');
    expect(capitalizeWords('McKenzie')).toBe('McKenzie');
    expect(capitalizeWords('')).toBe('');
  });
});

describe('formatAmountDraft', () => {
  it('mirrors the raw keystrokes, grouped the Indian way', () => {
    expect(formatAmountDraft('')).toBe('');
    expect(formatAmountDraft('12')).toBe('12');
    expect(formatAmountDraft('12.')).toBe('12.');
    expect(formatAmountDraft('12.5')).toBe('12.5');
    expect(formatAmountDraft('12500')).toBe('12,500');
    expect(formatAmountDraft('1234567.89')).toBe('12,34,567.89');
  });

  it('keeps a lone dot and drops leading zeros for display only', () => {
    expect(formatAmountDraft('.')).toBe('.');
    expect(formatAmountDraft('0.50')).toBe('0.50');
    expect(formatAmountDraft('007')).toBe('7');
    expect(formatAmountDraft('100000')).toBe('1,00,000');
  });
});
