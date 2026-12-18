import { round2, sumMoney } from '../money';

describe('round2', () => {
  it('rounds to two decimals and never returns negative zero', () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(99.99999999999999)).toBe(100);
    expect(round2(-0.001)).toBe(0);
    expect(round2(-2.345)).toBe(-2.35);
  });
});

describe('sumMoney', () => {
  it('adds two-decimal amounts to an exact total', () => {
    // 33.33 + 33.33 + 33.34 happens to come out exact in binary floats; the second triple does not.
    expect(sumMoney([33.33, 33.33, 33.34])).toBe(100);
    expect([0.02, 64.07, 35.91].reduce((sum, value) => sum + value, 0)).not.toBe(100); // the raw float
    expect(sumMoney([0.02, 64.07, 35.91])).toBe(100);
  });

  it('is zero for an empty list', () => {
    expect(sumMoney([])).toBe(0);
  });
});
