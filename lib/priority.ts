import type { Practice } from "./practice";

/** PRIORITY_RULE in seat-apprentice.ts, for the page: how far a run is moved in line, in seconds, and why. */
export function priorityFor({ smiledLastTime, midPractice }: Practice): { seconds: number; label: string } {
  if (smiledLastTime) return { seconds: -10, label: "calibration period" };
  return midPractice ? { seconds: 60, label: "trainees in an active session are seen first" } : { seconds: 0, label: "standard" };
}
