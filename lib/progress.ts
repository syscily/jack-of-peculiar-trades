import { priorityFor } from "./priority";
import type { AssessmentResponse, ListenerReport, StepStatus, StepStatuses } from "./types";

type Progress = Pick<AssessmentResponse, "assessment" | "listeners">;

export type ListenerStatus = { status: string; about: string };

/** How many attempts a step took. Most work the first time, which is only worth saying if it's asked for. */
export function attemptsNote(status: StepStatus | undefined, attempts = 1, evenIfOne = false): string | null {
  if (!status) return null;
  const count = `${attempts} attempt${attempts === 1 ? "" : "s"}`;
  if (status === "failed fast") return `Failed fast: ${count}, no ${attempts === 1 ? "" : "more "}retries.`;
  if (status === "failed") return `Gave up after ${count}.`;
  if (status === "retrying") return `Stumbled on attempt ${attempts}, so it's trying again.`;
  if (status === "unavailable") return "Chair unavailable: the marks stand.";
  if (attempts === 1 && !evenIfOne) return null;
  return status === "running" ? `On attempt ${attempts}.` : `Took ${count}.`;
}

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

/** Where tally-certificates is. */
export function tallyStatus({ assessment, listeners }: Progress): ListenerStatus | null {
  const report = listeners["tally-certificates"];
  if (report?.status === "done") {
    const { laughs, straightFaces } = report;
    return { status: "done", about: `Counted. Laughs graded so far: ${laughs}. Straight faces kept: ${straightFaces}.` };
  }
  if (assessment?.status !== "issued") return null;
  return trouble(report) ?? { status: "running", about: "Counting your certificate." };
}

/** Where record-progress is. */
export function progressStatus({ assessment, listeners }: Progress): ListenerStatus | null {
  const report = listeners["record-progress"];
  if (report?.status === "saved") return { status: "saved", about: "Saved to your own history, and no one else’s." };
  if (assessment?.status !== "issued") return null;
  return trouble(report) ?? { status: "running", about: "Adding this to your history." };
}

/** Where record-laugh-timeline is. A batch has no run until it closes, so this goes by what has been written. */
export function timelineStatus({ assessment }: Pick<Progress, "assessment">, isReporting: boolean): ListenerStatus | null {
  const { received = 0, writes = 0 } = assessment?.timeline ?? {};
  if (writes > 0) {
    return { status: "batched", about: `Batched ${received} readings into ${writes} write${writes === 1 ? "" : "s"}.` };
  }
  return isReporting ? { status: "waiting", about: "Collecting 5 readings, or 5 seconds’ worth." } : null;
}

/** What seat-apprentice's priority did with this assessment, going by why it was moved. */
export function priorityStatus(assessment: AssessmentResponse["assessment"] | undefined, advice: string[] | null): ListenerStatus | null {
  const isOpen = Boolean(assessment?.status);
  // Only someone who smiled last time gets advice.
  const smiledLastTime = Boolean(advice ?? assessment?.advice);
  if (!isOpen && !smiledLastTime) return null;
  const { seconds, label } = priorityFor({ smiledLastTime, midPractice: Boolean(assessment?.midPractice) });
  const signed = seconds > 0 ? `+${seconds}` : `${seconds}`.replace("-", "−");
  return { status: isOpen ? "opened" : "held", about: `Priority ${signed}: ${label}.` };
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
