import { barHeight, isDayTick, lineScale, niceCeil } from '../scale';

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

describe('lineScale', () => {
  it('puts the highest value at the top and the lowest at the bottom, inside the padding', () => {
    const { y, zeroY } = lineScale([100, 300, 200], 112, 6);
    expect(y(300)).toBe(6);
    expect(y(100)).toBe(106);
    expect(y(200)).toBe(56);
    expect(zeroY).toBeNull();
  });

  it('marks zero when the line crosses it', () => {
    const { y, zeroY } = lineScale([-100, 100], 112, 6);
    expect(zeroY).toBe(56);
    expect(y(-100)).toBe(106);
  });

  it('draws a flat line in the middle', () => {
    expect(lineScale([500, 500], 112, 6).y(500)).toBe(56);
  });
});
