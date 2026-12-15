import { barHeight, isDayTick, niceCeil } from '../scale';

describe('niceCeil', () => {
  it('rounds up to 1, 2 or 5 times a power of ten', () => {
    expect(niceCeil(1234)).toBe(2000);
    expect(niceCeil(480)).toBe(500);
    expect(niceCeil(0)).toBe(1);
  });
});

describe('barHeight', () => {
  it('scales against the highest value and keeps a minimum pill', () => {
    expect(barHeight(8546, 8546, 110, 6)).toBe(110);
    expect(barHeight(4273, 8546, 110, 6)).toBe(55);
    expect(barHeight(10, 8546, 110, 6)).toBe(6);
    expect(barHeight(0, 8546, 110, 6)).toBe(6);
    expect(barHeight(0, 0, 110, 6)).toBe(6);
  });
});

describe('isDayTick', () => {
  it('labels day 1 and every fifth day', () => {
    expect([1, 2, 4, 5, 10, 14, 15, 31].filter(isDayTick)).toEqual([1, 5, 10, 15]);
  });
});
