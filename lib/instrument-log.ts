import type { Assignment } from "./assignment";
import { HALFTIME_MS } from "./halftime";
import { priorityFor } from "./priority";
import type { Practice } from "./practice";
import { describeProtocol } from "./protocol-copy";
import { DECOYS } from "./rush";

/** The twelve, and an honest way to see each one. */
export const PRIMITIVES = {
  "Durable steps": "Finish Trial 1 with a laugh. Each measurement is a step of its own.",
  "Wait for event": "Laugh. The Lab waits until it hears from you.",
  "Fail fast": "Play music instead of laughing. In Trial 2, you may try again afterwards.",
  Invoke: "Finish Trial 1 with a laugh. The Review Board is a second function.",
  "Agent evals": "Give the Lab a sample. Each one is scored.",
  Throttling: "Arrive in a rush. Intake admits about 20 trainees a minute.",
  Priority: "Begin another session within 2 minutes of finishing one, or after a trial in which you smiled.",
  Debounce: "Finish laughing. The Lab waits for 2 quiet seconds.",
  Batching: "Laugh for 5 seconds. Your readings are filed together.",
  "Concurrency keys": "Begin a session. One clerk per case file. Only one task works on your file at a time, so nothing gets written over.",
  "Fan-out": "Finish Trial 1 with a laugh. One announcement starts three functions.",
  "Sleep and cancel": "Finish Trial 1. Then wait out the countdown, or begin Trial 2 early.",
} as const;

export type Primitive = keyof typeof PRIMITIVES;

/** Something that happened. Never something that would have. */
export type Finding = {
  primitive: Primitive;
  /** One sentence or two, with real numbers. Says which were measured, and which are only settings. */
  line: string;
  /** The function and step it happened in. */
  detail: string;
};

export type LogEntry = Finding & {
  /** When it was written down, as an ISO time. */
  at: string;
};

const NAMES = Object.keys(PRIMITIVES) as Primitive[];

export function notYetEnacted(entries: LogEntry[]): Primitive[] {
  return NAMES.filter((name) => !entries.some(({ primitive }) => primitive === name));
}

export const TOTAL = NAMES.length;

export function newestFirst(entries: LogEntry[]): LogEntry[] {
  return entries.toSorted((a, b) => b.at.localeCompare(a.at) || NAMES.indexOf(a.primitive) - NAMES.indexOf(b.primitive));
}

const seconds = (ms: number) => `${(Math.max(0, ms) / 1000).toFixed(1)} s`;

/** The time between two events, or null if either one's time is missing. */
export const between = (from: number | undefined, to: number | undefined) =>
  from === undefined || to === undefined ? null : to - from;

/** An ordinary start takes about a second, so a longer wait than this is worth logging. */
const ORDINARY_START_MS = 3_000;

type Arrival = Practice & { lane?: string; decoysAdmitted?: number };

/**
 * What intake did, going by how long it took. Inngest decides this before a run exists, and doesn't say why
 * one waited, so neither does the log.
 */
export function intake(arrival: Arrival, waitedMs: number | null): Finding[] {
  const { seconds: priority } = priorityFor(arrival);
  const isRush = Boolean(arrival.lane);
  const holdMs = Math.max(0, -priority * 1000);
  const findings: Finding[] = [];
  const detail = "seat-apprentice · open-the-door";
  if (priority !== 0) {
    const effect =
      priority < 0
        ? `You smiled last time, so the Lab added a ${-priority} s calibration period before your case opened (configured).`
        : `You’re in an active session, so you’d be seen up to ${priority} s ahead of newcomers in a line (configured).`;
    // A quick opening doesn't mean there was no line. They may have been moved past it.
    const opened = waitedMs === null ? "" : ` Your case opened after ${seconds(waitedMs)} (measured).`;
    const rush = isRush ? " Your decoys had the same priority." : "";
    findings.push({ primitive: "Priority", detail, line: effect + opened + rush });
  }
  if (waitedMs !== null && (isRush || waitedMs - holdMs > ORDINARY_START_MS)) {
    const line = isRush
      ? admittedAfter(waitedMs, arrival.decoysAdmitted)
      : `Admitted after ${seconds(waitedMs)} at intake (measured). It admits 20 a minute (configured).`;
    findings.push({ primitive: "Throttling", detail, line });
  }
  return findings;
}

/** How a rush went. Everyone in it has the same priority, so a low count is only the line's own doing. */
function admittedAfter(waitedMs: number, admitted: number | undefined): string {
  const inLine = `${seconds(waitedMs)} in line (measured).`;
  if (admitted === undefined) return `Admitted after ${inLine}`;
  if (admitted >= DECOYS) return `Admitted after ${admitted} decoys, ${inLine}`;
  return `Admitted after ${admitted} of ${DECOYS} decoys, ${inLine} The order isn’t guaranteed.`;
}

export const oneClerk = (): Finding => ({
  primitive: "Concurrency keys",
  line: "One clerk per case file. Only one task works on your file at a time, so nothing gets written over. (configured)",
  detail: "grade-laugh · open-assessment",
});

export const settled = (quietMs: number | null): Finding => ({
  primitive: "Debounce",
  line:
    quietMs === null
      ? "Only your last report was handed over."
      : `Only your last report was handed over, ${seconds(quietMs)} after it was sent (measured). The rule is 2 s of quiet (configured).`,
  detail: "finish-laugh · submit-final-take",
});

export const batched = (readings: number): Finding => ({
  primitive: "Batching",
  line: `Filed ${readings} ${readings === 1 ? "reading" : "readings"} in one write.`,
  detail: "record-laugh-timeline · save-timeline",
});

export const laughArrived = (waitedMs: number | null): Finding => ({
  primitive: "Wait for event",
  line: waitedMs === null ? "Your laugh arrived." : `Your laugh arrived ${seconds(waitedMs)} after your case opened (measured).`,
  detail: "grade-laugh · wait-for-evidence",
});

export const trial2Arrived = (waitedMs: number | null): Finding => ({
  primitive: "Wait for event",
  line: waitedMs === null ? "Trial 2 arrived." : `Trial 2 arrived after a wait of ${seconds(waitedMs)} (measured).`,
  detail: "score-take-2 · wait-for-attempt",
});

export const nothingArrived = (what: "laugh" | "Trial 2", waitedMs: number | null): Finding => ({
  primitive: "Wait for event",
  line: `${what === "laugh" ? "No laugh" : "No Trial 2"} arrived${waitedMs === null ? "" : ` in ${seconds(waitedMs)} (measured)`}. The Lab stopped waiting.`,
  detail: what === "laugh" ? "grade-laugh · wait-for-evidence" : "score-take-2 · wait-for-attempt",
});

export const failedFast = (reason: string, attempt: number, detail = "grade-laugh · check-evidence"): Finding => ({
  primitive: "Fail fast",
  line: `${reason} Turned away on attempt ${attempt + 1}, and marked not to be retried.`,
  detail,
});

export const heardLaughter = (isLaugh: boolean): Finding => ({
  primitive: "Agent evals",
  line: `Scored in Inngest: real laugh, ${isLaugh ? "yes" : "no"}.`,
  detail: "grade-laugh · record-real-laugh",
});

export const measuredLaugh = (certainty: number): Finding => ({
  primitive: "Durable steps",
  line: `Laughter confirmed: ${Math.round(certainty * 100)} out of 100. Result recorded.`,
  detail: "grade-laugh · measure-laugh",
});

export const measuredSmile = (smile: number, atMs: number): Finding => ({
  primitive: "Durable steps",
  line: `Biggest smile: ${Math.round(smile * 100)} out of 100, ${seconds(atMs)} into the trial. Result recorded.`,
  detail: "grade-laugh · measure-smile",
});

export const choseProtocol = (assignment: Assignment): Finding => ({
  primitive: "Durable steps",
  line: `${describeProtocol(assignment).asked} Chosen once and recorded. Reloads and retries show the same protocol.`,
  detail: "grade-laugh · choose-assignment",
});

export const stumbled = (stepId: string, attempt: number): Finding => ({
  primitive: "Durable steps",
  line: `This step stumbled on attempt ${attempt + 1}. Finished steps keep their results.`,
  detail: stepId,
});

export const recovered = (stepId: string, attempt: number): Finding => ({
  primitive: "Durable steps",
  line: `This step succeeded on attempt ${attempt + 1}. Finished steps kept their results.`,
  detail: stepId,
});

export const askedBoard = (answered: boolean): Finding => ({
  primitive: "Invoke",
  line: answered
    ? "Called a second function, panel-chair. It returned the Review Board notes."
    : "Called a second function, panel-chair. No notes came back, so the marks stand without them.",
  detail: "grade-laugh · ask-panel-chair",
});

export const scoredTrial1 = (score: number, keptStraightFace: boolean): Finding => ({
  primitive: "Agent evals",
  line: `Scored in Inngest: results ${Math.round(score * 100)}/100, straight face ${keptStraightFace ? "kept" : "not kept"}.`,
  detail: "grade-laugh · record-deadpan-score",
});

/** Never says which kind of note it was, or that there are kinds to compare. */
export const drewNote = (): Finding => ({
  primitive: "Agent evals",
  line: "Your technician’s note was drawn at random. The note is under evaluation, not you.",
  detail: "grade-laugh · halftime-tip",
});

export const scoredTrial2 = (scores: Record<string, boolean>): Finding => ({
  primitive: "Agent evals",
  line:
    "hit-target" in scores
      ? `Scored your technician’s note in Inngest: target ${scores["hit-target"] ? "met" : "not met"}.`
      : "Scored in Inngest: Trial 2 was not taken. The technician’s note gets no other marks.",
  detail: "score-take-2 · write-scores",
});

/** Each of the three writes its own, in its own run. */
export const startedByCertificate = (detail: string, afterMs: number | null): Finding => ({
  primitive: "Fan-out",
  line: `certificate.issued started ${detail.split(" ")[0]}${afterMs === null ? "" : ` ${seconds(afterMs)} after it was sent (measured)`}.`,
  detail,
});

export const fellAsleep = (): Finding => ({
  primitive: "Sleep and cancel",
  line: `The countdown went to sleep for ${HALFTIME_MS / 1000} s (configured).`,
  detail: "schedule-retake · halftime",
});

export const wokeUp = (sleptMs: number): Finding => ({
  primitive: "Sleep and cancel",
  line: `The countdown woke after ${seconds(sleptMs)} (measured), and opened Trial 2.`,
  detail: "schedule-retake · open-take-2",
});

/** From the route that sent it: a cancelled run can't write anything down. */
export const sentCancel = (leftMs: number): Finding => ({
  primitive: "Sleep and cancel",
  line: `You were ready. The Lab sent the countdown its cancellation with ${seconds(leftMs)} left (measured).`,
  detail: "retake.started-early → schedule-retake",
});
