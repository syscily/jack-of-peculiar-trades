import type { AssessmentResponse, ListenerReport, StepStatuses } from "./types";

type Progress = Pick<AssessmentResponse, "assessment" | "listeners">;

export type ListenerStatus = { status: string; about: string };

/** Each of the certificate's listeners retries on its own, so this only ever describes one of them. */
function trouble(report: ListenerReport | undefined): ListenerStatus | null {
  if (report?.status === "retrying") return { status: "retrying", about: "Stumbled, so it's trying again. Nothing else is affected." };
  if (report?.status === "failed") return { status: "failed", about: "Gave up. Nothing else is affected." };
  return null;
}

/** Where schedule-retake is. A cancelled run can't report on itself, so this goes by what cancelled it. */
export function retakeStatus({ assessment, listeners }: Progress, showTime: (iso: string) => string): ListenerStatus | null {
  if (assessment?.take2 === "opened") return { status: "woke up", about: "Woke up, take 2 open." };
  if (assessment?.take2 === "started early") return { status: "cancelled", about: "Cancelled by retake.started-early." };
  const stumble = trouble(listeners["schedule-retake"]);
  if (stumble) return stumble;
  if (!assessment?.wakeAt) return null;
  if (assessment.replaced) return { status: "cancelled", about: "Cancelled by assessment.started." };
  return { status: "sleeping", about: `Sleeping until ${showTime(assessment.wakeAt)}.` };
}

/** Where tally-certificates is. A batch has no run until it closes, so until then this goes by the certificate. */
export function tallyStatus({ assessment, listeners }: Progress): ListenerStatus | null {
  const report = listeners["tally-certificates"];
  if (report?.status === "done") {
    const batch = report.batchSize === 1 ? "in a batch of its own" : `in a batch of ${report.batchSize}`;
    const count = `${report.laughs} graded, ${report.straightFaces} straight-faced`;
    return { status: "done", about: `Counted ${batch}. All laughs so far: ${count}.` };
  }
  if (assessment?.status !== "issued") return null;
  return trouble(report) ?? { status: "batched", about: "Waiting for 5 certificates, or 10 seconds." };
}

export type DebounceStatus = { status: "waiting" | "settled"; about: string };

/** Where finish-laugh is. A debounced run doesn't exist until it settles, so this goes by what the panel has received. */
export function debounceStatus(steps: StepStatuses, isReporting: boolean): DebounceStatus | null {
  if (steps["wait-for-evidence"] === "completed") return { status: "settled", about: "Settled, evidence submitted." };
  if (isReporting && steps["wait-for-evidence"] === "waiting") {
    return { status: "waiting", about: "Waiting for 2 quiet seconds." };
  }
  return null;
}

/** The same apprentice started again before this one was graded, so its run was cancelled. */
export function wasReplaced(assessment: AssessmentResponse["assessment"] | undefined): boolean {
  return Boolean(assessment?.replaced) && assessment?.status !== "issued" && assessment?.status !== "dismissed";
}
