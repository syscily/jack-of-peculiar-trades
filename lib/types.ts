import type { Assignment, Attempt } from "./assignment";
import type { LogEntry } from "./instrument-log";
import type { SmileReading } from "./smile";

/** What the microphone measured. No audio ever leaves the page, only these numbers. */
export type Laugh = {
  /** Time spent audibly laughing. */
  durationMs: number;
  /** How loud the loudest second was, in dBFS (0 is the loudest possible). */
  loudDb: number;
  /** The loudest moment, in dBFS. */
  peakDb: number;
  /** The middle note, or null if there was no clear one. Still measured, but no longer graded. */
  pitchHz: number | null;
  /** How sure the sound classifier is that this was laughter, from 0 to 1. Null if it couldn't run. */
  laughConfidence: number | null;
  /** The strongest sound that wasn't laughter, such as "Music". */
  heardInstead: string | null;
};

/** What the camera measured, on a scale of 0 to 1. No picture ever leaves the page. */
export type Smile = {
  maxSmile: number;
  /** One reading for each moment a face was in view. */
  smileTimeline: SmileReading[];
};

/** Everything the browser sends about one take. */
export type Evidence = { laugh: Laugh; smile: Smile };

/** Sent every second during Trial 1. Always covers the whole laugh so far, since only the last one is graded. */
export type LaughReport = Evidence & { elapsedMs: number; isFinal: boolean; reading: Reading };

/** One point on the timeline: how the second before it went. Levels are from 0 to 1. */
export type Reading = {
  elapsedMs: number;
  laugh: number;
  /** Left out if no face was in view. */
  smile?: number;
  /** How open the mouth was on average. Left out if no face was in view, and by older sessions. */
  mouth?: number;
  /** When that second first counted as a smile, if it did. */
  smiledAtMs?: number;
};

export type Timeline = {
  readings: Reading[];
  /** How many reports it took, and how many writes. Batching keeps the second number small. */
  received: number;
  writes: number;
  /** The runs already saved, so a repeat adds nothing. */
  savedRuns: string[];
};

export type AssessmentStatus = "waiting" | "grading" | "issued" | "dismissed";

export type StepStatus = "running" | "waiting" | "completed" | "retrying" | "failed" | "failed fast" | "timed out" | "unavailable";

/** Everything the Lab has written down about one assessment. */
export type Assessment = {
  assessmentId: string;
  apprenticeId: string;
  status: AssessmentStatus;
  laugh?: Laugh;
  laughCertainty?: number;
  maxSmile?: number;
  /** When the biggest smile happened, in ms from the start of the take. */
  maxSmileAtMs?: number;
  deadpanScore?: number;
  verdict?: string;
  assignment?: Assignment;
  attempt?: Attempt;
  /** How the take went, second by second. */
  timeline?: Timeline;
  /** When the countdown ends, as an ISO time. */
  wakeAt?: string;
  /** The Technician's note, shown during the countdown. */
  tip?: string;
  /** How Trial 2 was opened: by the countdown, or by a trainee who couldn't wait. */
  take2?: "opened" | "started early";
  /** The same trainee has since started another assessment. */
  replaced?: boolean;
  /** Shown before the take to someone who smiled last time. */
  advice?: string[];
  /** They had just finished another assessment. */
  midPractice?: true;
  /** Why no Results were issued. */
  dismissal?: string;
};

/** What the page's own requests add to an assessment. */
export type AssessmentNotes = { take2?: "started early"; replaced?: true; advice?: string[]; midPractice?: true };

export type StepStatuses = Record<string, StepStatus>;

/** How many attempts each step has had so far. */
export type StepAttempts = Record<string, number>;

/** Inngest's own count: attempt is 0 the first time. */
export type Tries = { attempt: number; maxAttempts?: number; runId?: string };

/** The functions that certificate.issued starts. */
export type Listener = "schedule-retake" | "tally-certificates" | "record-progress";

/** The Lab's running count. */
export type Tally = { laughs: number; straightFaces: number };

/** One assessment's points: overall out of 100, the face out of 70 and the laugh out of 30. */
export type Marks = { overall: number; straightFace: number; laughter: number };

/** What a listener says about itself. Each has its own, so one's trouble never shows up on the others. */
export type ListenerReport =
  | { status: "retrying" | "recovered" | "failed" | "saved" }
  | ({ status: "done" } & Tally);

export type ListenerReports = Partial<Record<Listener, ListenerReport>>;

/** What GET /api/assessments/[id] returns. */
export type AssessmentResponse = {
  assessment: Omit<Assessment, "apprenticeId"> | null;
  steps: StepStatuses;
  attempts: StepAttempts;
  listeners: ListenerReports;
  /** The Instrument log. Left out by the oldest sessions. */
  log?: LogEntry[];
};

/** What GET /api/assessments/[id]/history returns: the same trainee's earlier marks, oldest first. */
export type HistoryResponse = { earlier: Marks[] };
