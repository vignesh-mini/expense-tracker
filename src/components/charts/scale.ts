/** Shared scale helpers for the hand-drawn charts (lessons 11 and 22). */

/** 1234 -> 2000, 480 -> 500, 7 -> 10: a ceiling that gives round axis labels. */
export function niceCeil(value: number): number {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude; // 1 .. 9.99
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return nice * magnitude;
}
