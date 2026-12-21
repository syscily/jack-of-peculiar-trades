import type { Rank } from "./types";

/** Improvements needed to reach each rank. Master of None is the highest rank possible. */
const THRESHOLDS: [number, Rank][] = [
  [6, "Master of None"],
  [3, "Craftsman"],
  [1, "Journeyman"],
  [0, "Apprentice"],
];

export function rankFor(improvements: number): Rank {
  for (const [needed, rank] of THRESHOLDS) {
    if (improvements >= needed) return rank;
  }
  return "Apprentice";
}
