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
