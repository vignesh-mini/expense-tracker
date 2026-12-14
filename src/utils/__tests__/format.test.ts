import { daysInMonth, formatRelativeTime, isValidISODate, sanitizeAmountInput, shiftMonth } from '../format';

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
