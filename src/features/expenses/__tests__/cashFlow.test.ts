import { toCashFlow, toFlowBar } from '../cashFlow';

describe('toCashFlow', () => {
  it('keeps set-aside money out of spending and counts it as saved', () => {
    const flow = toCashFlow(43792, 26419.3, 8000);
    expect(flow.saved).toBeCloseTo(17372.7);
    expect(flow.left).toBeCloseTo(9372.7);
    expect(flow.savingsRate).toBe(40); // (43792 - 26419.3) / 43792
  });

  it('goes negative when living expenses beat income, and reports no rate without income', () => {
    expect(toCashFlow(10000, 12000, 0)).toMatchObject({ saved: -2000, left: -2000, savingsRate: -20 });
    expect(toCashFlow(0, 500, 0).savingsRate).toBeNull();
  });

  it('shows a shortfall when set-aside money exceeds what was left', () => {
    const flow = toCashFlow(10000, 7000, 5000);
    expect(flow.saved).toBe(3000);
    expect(flow.left).toBe(-2000);
  });

  it('balances to the paisa instead of leaving a float crumb (audit M4)', () => {
    expect(toCashFlow(100, 33.33 + 33.33, 33.34).left).toBe(0);
    // 100 - 8.21 is 91.78999999999999 in binary floats; unrounded, "left" came out negative.
    expect(toCashFlow(100, 8.21, 91.79)).toMatchObject({ saved: 91.79, left: 0 });
  });
});

describe('toFlowBar', () => {
  it('matches the spec example and always adds up to 100', () => {
    // December 2026 in the Fresh Light spec: 34% / 18% / 48%
    expect(toFlowBar({ income: 43792, spent: 14906.3, setAside: 8000 })).toEqual({ spent: 34, setAside: 18, left: 48 });
  });

  it('clamps an overspent month instead of overflowing', () => {
    expect(toFlowBar({ income: 1000, spent: 1500, setAside: 200 })).toEqual({ spent: 100, setAside: 0, left: 0 });
    expect(toFlowBar({ income: 1000, spent: 700, setAside: 500 })).toEqual({ spent: 70, setAside: 30, left: 0 });
  });

  it('has no bar without income', () => {
    expect(toFlowBar({ income: 0, spent: 500, setAside: 0 })).toBeNull();
  });
});
