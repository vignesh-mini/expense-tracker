/** Shared scale helpers for the hand-drawn charts (lessons 11 and 22). */

/** 1234 -> 2000, 480 -> 500, 7 -> 10: a ceiling that gives round axis labels. */
export function niceCeil(value: number): number {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude; // 1 .. 9.99
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return nice * magnitude;
}

/**
 * Bar height in pixels (Fresh Light spec 8.12): value / highest x plot height,
 * never below `min`, so an empty day still shows a small pill and the row of
 * days reads as a timeline. With nothing to compare against every bar is `min`.
 */
export function barHeight(value: number, highest: number, plot: number, min: number): number {
  if (highest <= 0 || value <= 0) return min;
  return Math.max(min, (value / highest) * plot);
}

/** Spec 8.12 x-axis: the first day, then every 5th (1, 5, 10, 15 ...). */
export function isDayTick(day: number): boolean {
  return day === 1 || day % 5 === 0;
}

/**
 * Lesson 45, the line chart's vertical scale: value -> y in pixels, highest
 * value at the top. Unlike bars, a line may go below zero (net worth with a
 * loan), so the range is the data's own min..max, padded so the stroke is not
 * clipped. `zeroY` is where 0 falls when the line crosses it, else null.
 */
export function lineScale(
  values: readonly number[],
  height: number,
  pad = 6,
): { y: (value: number) => number; zeroY: number | null } {
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (values.length === 0) min = max = 0;
  if (min === max) {
    // A flat line sits in the middle instead of dividing by zero.
    min -= 1;
    max += 1;
  }
  const y = (value: number) => pad + ((max - value) / (max - min)) * (height - pad * 2);
  return { y, zeroY: min < 0 && max > 0 ? y(0) : null };
}
