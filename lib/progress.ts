import type { AssessmentResponse } from "./types";

type Progress = Pick<AssessmentResponse, "assessment">;

export type RetakeStatus = { status: "sleeping" | "woke up" | "cancelled"; about: string };

/** Where schedule-retake is. A cancelled run can't report on itself, so this goes by what cancelled it. */
export function retakeStatus({ assessment }: Progress, showTime: (iso: string) => string): RetakeStatus | null {
  if (!assessment?.wakeAt) return null;
  if (assessment.take2 === "opened") return { status: "woke up", about: "Woke up, take 2 open." };
  if (assessment.take2 === "started early") return { status: "cancelled", about: "Cancelled by retake.started-early." };
  if (assessment.replaced) return { status: "cancelled", about: "Cancelled by assessment.started." };
  return { status: "sleeping", about: `Sleeping until ${showTime(assessment.wakeAt)}.` };
}

/** The same apprentice started again before this one was graded, so its run was cancelled. */
export function wasReplaced(assessment: AssessmentResponse["assessment"] | undefined): boolean {
  return Boolean(assessment?.replaced) && assessment?.status !== "issued" && assessment?.status !== "dismissed";
}
