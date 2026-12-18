/**
 * Money arithmetic, PURE (audit M4). Tested in money.test.ts.
 *
 * Amounts are JavaScript numbers, i.e. binary floats, and a float cannot hold
 * most two-decimal values exactly: 0.02 + 64.07 + 35.91 is 99.99999999999999,
 * not 100. Left alone, that makes a goal that is plainly reached report
 * `remaining > 0`, `percent 99` and `done false`, and a month that balanced to
 * the paisa show "left ₹-0.00". Every SUM the app compares or displays goes
 * through `round2` so paise stay paise.
 *
 * (The production answer is integer paise everywhere; rounding at the edges
 * is the smallest honest fix for a ledger that stores rupees with decimals.)
 */

/**
 * Rounds to two decimals, half AWAY from zero on both sides (-2.345 -> -2.35, as a
 * bank would). `Math.round` alone rounds a negative half towards +∞ (-234.5 -> -234),
 * so the sign is split off first. `Number.EPSILON` nudges values like 1.005, which is
 * really 1.00499…, the way a human reads them.
 */
export function round2(value: number): number {
  const magnitude = Math.round((Math.abs(value) + Number.EPSILON) * 100) / 100;
  // `-0` would survive a plain multiply, and Object.is(-0, 0) is false: never hand a
  // "negative zero" to a test or a display.
  return value < 0 && magnitude !== 0 ? -magnitude : magnitude;
}

/** The sum of a list of amounts, rounded once at the end (rounding each step would compound the error). */
export function sumMoney(values: readonly number[]): number {
  return round2(values.reduce((sum, value) => sum + value, 0));
}
