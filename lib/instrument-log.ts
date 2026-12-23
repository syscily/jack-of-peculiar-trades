import type { Assignment } from "./assignment";
import { HALFTIME_MS } from "./halftime";
import { priorityFor } from "./priority";
import type { Practice } from "./practice";
import { describeProtocol } from "./protocol-copy";
import { INTAKE_PER_MINUTE } from "./queue";
import { QUIET_S } from "./reports";
import { DECOYS } from "./rush";

/** The twelve, and an honest way to see each one. */
export const PRIMITIVES = {
  "Durable steps": "Finish Trial 1 with a laugh. Each measurement is a step of its own.",
  "Wait for event": "Laugh. The Lab waits until it hears from you.",
  "Fail fast": "Play music instead of laughing. The Lab rejects the sample and does not retry. Try it in Trial 2 to keep your session going.",
  Invoke: "Finish Trial 1 with a laugh. The Review Board is a second function.",
  "Agent evals": "Give the Lab a sample. Each one is scored.",
  Throttling: `Arrive in a rush. Intake admits about ${INTAKE_PER_MINUTE} trainees a minute.`,
  Priority: "Begin another session within 2 minutes of finishing one, or after a trial in which you smiled.",
  Debounce: `Finish laughing. The Lab waits for ${QUIET_S} quiet seconds.`,
  Batching: "Laugh for 5 seconds. Your readings are filed together.",
  "Concurrency keys": "Begin a session. One clerk per file. Tasks on your file take turns, so nothing gets written over.",
  "Fan-out": "Finish Trial 1 with a laugh. One announcement starts three functions.",
  "Sleep and cancel": "Finish Trial 1. Then wait out the countdown, or begin Trial 2 early.",
} as const;

/** The way to see "Fail fast" where the ear model isn't available. Loud music would be graded there, but silence never is. */
export const FAIL_FAST_BY_LOUDNESS =
  "Stay silent instead of laughing. On this device the Lab can’t recognize music, so it rejects by loudness instead.";

export type Primitive = keyof typeof PRIMITIVES;

/** Something that happened. Never something that would have. */
export type Finding = {
  primitive: Primitive;
  /** A sentence or two. */
  line: string;
  /** What a clock or a count said, if anything did. */
  measured?: string;
  /** What the settings say, if one applies. Never passed off as a measurement. */
  rule?: string;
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

/** An ordinary start takes about a second, so a longer wait than this is worth a mention. */
const ORDINARY_START_MS = 3_000;
/** Quicker than this, and the log says there was no line. */
const NO_LINE_MS = 1_000;

const INTAKE_RULE = `about ${INTAKE_PER_MINUTE} trainees a minute`;

type Arrival = Practice & { lane?: string; decoysAdmitted?: number };

/**
 * What intake did, going by how long it took. Inngest decides this before a run exists, and doesn't say why
 * one waited, so neither does the log.
 */
export function intake(arrival: Arrival, waitedMs: number | null): Finding[] {
  const { seconds: priority } = priorityFor(arrival);
  const isRush = Boolean(arrival.lane);
  const findings: Finding[] = [];
  const detail = "seat-apprentice · open-the-door";
  if (priority !== 0) {
    const isHeld = priority < 0;
    const effect = isHeld
      ? `You smiled last time, so the Lab held a ${-priority}-second calibration period before your session started.`
      : isRush
        ? "You’re mid-session, so you rank ahead of newcomers."
        : "You’re mid-session, so you’d be seen ahead of newcomers if there were a line.";
    // Everyone in a rush has the same priority, so nobody in it was seen ahead of anybody.
    const inRush = isHeld ? " Your decoys had the same priority." : " Your decoys have the same rank, so you waited your turn.";
    const outcome = isRush ? inRush : isHeld ? "" : wasThereALine(waitedMs);
    findings.push({
      primitive: "Priority",
      detail,
      line: effect + outcome,
      ...(waitedMs !== null && { measured: `started after ${seconds(waitedMs)}` }),
      rule: isHeld ? `smiled last time: ${-priority} s calibration` : "active sessions: seen first",
    });
  }
  // Only a rush is sure to have met the throttle. Any other slow start could be slow for another reason.
  if (waitedMs !== null && isRush) {
    const measured = `${seconds(waitedMs)} in line`;
    findings.push({ primitive: "Throttling", detail, line: admittedAfter(arrival.decoysAdmitted), measured, rule: INTAKE_RULE });
  }
  return findings;
}

/** Any longer than this could have been a line or only a slow start, so the log never says there was one. */
function wasThereALine(waitedMs: number | null): string {
  if (waitedMs === null) return "";
  if (waitedMs < NO_LINE_MS) return " There wasn’t.";
  return waitedMs > ORDINARY_START_MS ? " You waited, but the Lab can’t tell why." : "";
}

/** How a rush went. Everyone in it has the same priority, so a low count is only the line's own doing. */
function admittedAfter(admitted: number | undefined): string {
  if (admitted === undefined) return "Admitted after a wait in line.";
  if (admitted >= DECOYS) return `Admitted after ${admitted} decoys.`;
  return `Admitted after ${admitted} of ${DECOYS} decoys. The order isn’t guaranteed.`;
}

export const oneClerk = (): Finding => ({
  primitive: "Concurrency keys",
  line: "One clerk per file. Tasks on your file take turns, so nothing gets written over.",
  rule: "one task per file at a time",
  detail: "grade-laugh · open-assessment",
});

export const settled = (quietMs: number | null): Finding => ({
  primitive: "Debounce",
  line: `Your laugh was filed once you’d been quiet for ${QUIET_S} seconds. Only your final report counts.`,
  ...(quietMs !== null && { measured: `filed ${seconds(quietMs)} after your last report` }),
  rule: `${QUIET_S} s of quiet`,
  detail: "finish-laugh · submit-final-take",
});

export const batched = (readings: number): Finding => ({
  primitive: "Batching",
  line: `Filed ${readings} ${readings === 1 ? "reading" : "readings"} in one write.`,
  detail: "record-laugh-timeline · save-timeline",
});

export const laughArrived = (waitedMs: number | null): Finding => ({
  primitive: "Wait for event",
  line: "Your laugh arrived.",
  ...(waitedMs !== null && { measured: `${seconds(waitedMs)} after your session started` }),
  detail: "grade-laugh · wait-for-evidence",
});

export const trial2Arrived = (waitedMs: number | null): Finding => ({
  primitive: "Wait for event",
  line: "Trial 2 arrived.",
  ...(waitedMs !== null && { measured: `after a wait of ${seconds(waitedMs)}` }),
  detail: "score-take-2 · wait-for-attempt",
});

export const nothingArrived = (what: "laugh" | "Trial 2", waitedMs: number | null): Finding => ({
  primitive: "Wait for event",
  line: `${what === "laugh" ? "No laugh" : "No Trial 2"} arrived. The Lab stopped waiting.`,
  ...(waitedMs !== null && { measured: `waited ${seconds(waitedMs)}` }),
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

export const measuredMouth = (opening: number | null): Finding => ({
  primitive: "Durable steps",
  line: `Mouth opening: ${opening === null ? "no readings" : `${opening}% on average`}. Result recorded.`,
  detail: "grade-laugh · measure-mouth",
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
  line: `certificate.issued started ${detail.split(" ")[0]}.`,
  ...(afterMs !== null && { measured: `${seconds(afterMs)} after it was sent` }),
  detail,
});

export const fellAsleep = (): Finding => ({
  primitive: "Sleep and cancel",
  line: "The countdown went to sleep.",
  rule: `${HALFTIME_MS / 1000} s of sleep`,
  detail: "schedule-retake · halftime",
});

export const wokeUp = (sleptMs: number): Finding => ({
  primitive: "Sleep and cancel",
  line: "The countdown woke, and opened Trial 2.",
  measured: `woke after ${seconds(sleptMs)}`,
  detail: "schedule-retake · open-take-2",
});

/** From the route that sent it: a cancelled run can't write anything down. */
export const sentCancel = (leftMs: number): Finding => ({
  primitive: "Sleep and cancel",
  line: "You were ready. The Lab sent the countdown its cancellation.",
  measured: `sent with ${seconds(leftMs)} left`,
  detail: "retake.started-early → schedule-retake",
});
