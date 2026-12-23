import { letterGrade, percentOf } from "./report-card";
import { LAUGH_POINTS, laughPoints } from "./scoring";
import { SMILE_THRESHOLD } from "./smile";

/** How Trial 1 went. The Review Board's note and the stamp both go by this, so they always agree. */
export type Situation = "held, strong laugh" | "held, weak laugh" | "smiled";

export function situationOf({ maxSmile, laughCertainty }: { maxSmile: number; laughCertainty: number }): Situation {
  if (maxSmile >= SMILE_THRESHOLD) return "smiled";
  const laughter = letterGrade(percentOf(laughPoints(laughCertainty), LAUGH_POINTS));
  return laughter.startsWith("A") ? "held, strong laugh" : "held, weak laugh";
}

/** The two lines of the stamp. */
export const STAMPS: Record<Situation, [string, string]> = {
  "held, strong laugh": ["Certified", "deadpan"],
  "held, weak laugh": ["Provisionally", "deadpan"],
  smiled: ["Under", "observation"],
};
