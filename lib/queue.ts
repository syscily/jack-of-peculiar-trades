import type { AssessmentResponse } from "./types";

/** How many intake lets in a minute, after a small first burst. seat-apprentice's throttle, and what the log says of it. */
export const INTAKE_PER_MINUTE = 20;

/** How long an assessment may wait in line before it expires. */
export const LONGEST_WAIT_S = 60;

/** An ordinary start takes about a second. Longer than this means there's a line. */
const ORDINARY_START_MS = 3_000;
/** Inngest expires the run, and the page only watches the clock, so it allows a little extra. */
const GRACE_MS = 3_000;

export type Place = "opened" | "starting" | "in line" | "expired" | "replaced";

/** Where a new assessment is. A run that hasn't started can't report on itself, so this goes by the time waited, not counting any advice. */
export function placeInLine(progress: AssessmentResponse | null, waitedMs: number): Place {
  if (progress?.assessment?.status) return "opened";
  if (progress?.assessment?.replaced) return "replaced";
  if (waitedMs > LONGEST_WAIT_S * 1000 + GRACE_MS) return "expired";
  return waitedMs > ORDINARY_START_MS ? "in line" : "starting";
}
