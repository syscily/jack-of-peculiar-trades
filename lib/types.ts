/** What the microphone measured. No audio ever leaves the page, only these numbers. */
export type Laugh = {
  /** Time spent audibly laughing. */
  durationMs: number;
  /** Average loudness while laughing, in dBFS (0 is the loudest possible). */
  avgDb: number;
  /** The loudest moment, in dBFS. */
  peakDb: number;
};

/** What the camera measured, on a scale of 0 to 1. Null until the guild gets a camera (Stage 2). */
export type Smile = {
  maxSmile: number;
  smileTimeline: { atMs: number; smile: number }[];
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
  deadpanScore?: number;
  verdict?: string;
  /** Why no certificate was issued. */
  dismissal?: string;
};

export type StepStatuses = Record<string, StepStatus>;

/** What GET /api/assessments/[id] returns. */
export type AssessmentResponse = {
  assessment: Omit<Assessment, "apprenticeId"> | null;
  steps: StepStatuses;
};
