import { toCashFlow } from '../cashFlow';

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
});
