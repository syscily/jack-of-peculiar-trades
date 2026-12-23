import type { Attempt } from "./assignment";
import { letterGrade, percentOf } from "./report-card";
import { LAUGH_POINTS, laughPoints } from "./scoring";
import { SMILE_THRESHOLD } from "./smile";

/** How Trial 1 went. The Review Board's note goes by this, and so does the stamp, unless Trial 2 changes it. */
export type Situation = "held, strong laugh" | "held, weak laugh" | "smiled";

export function situationOf({ maxSmile, laughCertainty }: { maxSmile: number; laughCertainty: number }): Situation {
  if (maxSmile >= SMILE_THRESHOLD) return "smiled";
  const laughter = letterGrade(percentOf(laughPoints(laughCertainty), LAUGH_POINTS));
  return laughter.startsWith("A") ? "held, strong laugh" : "held, weak laugh";
}

/**
 * What a smile in Trial 2 changes: the stamp, and a line after the Board's note, which was written before Trial 2.
 * Null if there wasn't one, or if Trial 1 had a smile already.
 */
export function reopenedBy(attempt: Attempt | undefined, trial1: Situation): { situation: Situation; remark: string } | null {
  if (!attempt || attempt.smiledAtMs === null || trial1 === "smiled") return null;
  const at = (attempt.smiledAtMs / 1000).toFixed(1);
  return { situation: "smiled", remark: `Then came Trial 2. A smile was detected at ${at}\u00a0s. The Board has reopened the file.` };
}

/** The rank on the stamp, and the caption under it. */
export const STAMPS: Record<Situation, [string, string]> = {
  "held, strong laugh": ["Specialist", "Qualified to laugh at your own jokes without smiling."],
  "held, weak laugh": ["Technician", "Qualified to laugh at a coworker’s joke without smiling."],
  smiled: ["Trainee", "Not yet qualified. Laughs. Smiles. Working on it."],
};
