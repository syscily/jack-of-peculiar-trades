import type { Assignment, Attempt, Strategy } from "./assignment";
import type { SmileReading } from "./smile";

/** What the microphone measured. No audio ever leaves the page, only these numbers. */
export type Laugh = {
  /** Time spent audibly laughing. */
  durationMs: number;
  /** Average loudness while laughing, in dBFS (0 is the loudest possible). */
  avgDb: number;
  /** The loudest moment, in dBFS. */
  peakDb: number;
  /** The middle note, or null if there was no clear one. */
  pitchHz: number | null;
};

/** What the camera measured, on a scale of 0 to 1. No picture ever leaves the page. */
export type Smile = {
  maxSmile: number;
  /** One reading for each moment a face was in view. */
  smileTimeline: SmileReading[];
};

export type AssessmentStatus = "waiting" | "grading" | "issued" | "dismissed";

export type StepStatus = "running" | "waiting" | "completed" | "failed" | "timed out";

/** Everything the guild has written down about one assessment. */
export type Assessment = {
  assessmentId: string;
  apprenticeId: string;
  status: AssessmentStatus;
  laugh?: Laugh;
  laughStrength?: number;
  maxSmile?: number;
  /** When the biggest smile happened, in ms from the start of the take. */
  maxSmileAtMs?: number;
  deadpanScore?: number;
  verdict?: string;
  assignment?: Assignment;
  attempt?: Attempt;
  /** Why no certificate was issued. */
  dismissal?: string;
};

/** Attempts so far under each coaching strategy, and their average improvement. */
export type Research = Record<Strategy, { attempts: number; average: number }>;

export type StepStatuses = Record<string, StepStatus>;

/** What GET /api/assessments/[id] returns. */
export type AssessmentResponse = {
  assessment: Omit<Assessment, "apprenticeId"> | null;
  steps: StepStatuses;
};
