import type { AssessmentResponse } from "./types";

/** The same apprentice started again before this one was graded, so its run was cancelled. */
export function wasReplaced(assessment: AssessmentResponse["assessment"] | undefined): boolean {
  return Boolean(assessment?.replaced) && assessment?.status !== "issued" && assessment?.status !== "dismissed";
}
