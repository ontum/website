// Bento compositions on a 4-column grid, keyed by item count. Every composition's cells sum to a multiple of 4 (no orphan cell).
// "F" is the connectivity scene ([...slug].astro), 8 cells. A page never uses the same composition twice (test/claims.mjs copyLint). Counts not listed render as a list instead.
export const COMPOSITIONS: Record<number, [string, string[]]> = {
  2: ["D", ["2x1", "2x1"]],
  3: ["A", ["2x2", "2x1", "2x1"]],
  4: ["B", ["1x2", "2x1", "1x1", "3x1"]],
  5: ["E", ["2x2", "1x2", "1x1", "1x1", "4x1"]],
  6: ["C", ["2x1", "1x1", "1x1", "1x1", "1x1", "2x1"]],
};
export const hasBento = (n: number) => n in COMPOSITIONS;
