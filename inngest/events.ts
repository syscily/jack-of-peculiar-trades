import { eventType, staticSchema } from "inngest";
import type { Trait } from "@/lib/assignment";
import type { Laugh, Smile } from "@/lib/types";

type AssessmentStarted = {
  assessmentId: string;
  apprenticeId: string;
  firstAttempt: boolean;
  // The priority rule needs the next two. If one were missing, the rule would quietly give 0.
  /** Their last take had a smile in it. */
  smiledLastTime: boolean;
  /** They finished an assessment in the last two minutes. */
  midPractice: boolean;
  // Only for "Send a rush". See lib/rush.ts.
  /** Which line to wait in. Everyone without one shares the public line. */
  lane?: string;
  /** Not a real trainee: only there to take up a place in line. */
  isDecoy?: boolean;
};

/** Sent when the trainee presses Start. */
export const assessmentStarted = eventType("assessment.started", {
  schema: staticSchema<AssessmentStarted>(),
});

type AssessmentOpened = AssessmentStarted & {
  // Both are for the Instrument log.
  /** When assessment.started was sent. */
  startedAt?: number;
  /** In a rush, how many decoys had been let in by the time this trainee was. */
  decoysAdmitted?: number;
};

/** Sent by seat-apprentice when it is their turn. */
export const assessmentOpened = eventType("assessment.opened", {
  schema: staticSchema<AssessmentOpened>(),
});

type LaughReported = {
  assessmentId: string;
  apprenticeId: string;
  elapsedMs: number;
  /** The last report, sent once the sound has been classified. */
  isFinal: boolean;
  /** How the latest second went, for the timeline. */
  reading: unknown;
  laugh: unknown;
  smile: unknown;
};

/** Sent every second while the trainee laughs. Each report covers the whole laugh so far. */
export const laughReported = eventType("laugh.reported", {
  schema: staticSchema<LaughReported>(),
});

type EvidenceSubmitted = {
  assessmentId: string;
  apprenticeId: string;
  /** Straight from the browser. The check-evidence step decides whether to believe it. */
  laugh: unknown;
  smile: unknown;
  /** When its last report was sent, for the Instrument log. */
  lastReportAt?: number;
};

/** Sent when the laugh is over, with the evidence from its last report. */
export const evidenceSubmitted = eventType("evidence.submitted", {
  schema: staticSchema<EvidenceSubmitted>(),
});

type AssessmentDismissed = {
  assessmentId: string;
  apprenticeId: string;
  /** In the Lab's words, ready to show. */
  reason: string;
};

/** Sent when grading has failed for good. */
export const assessmentDismissed = eventType("assessment.dismissed", {
  schema: staticSchema<AssessmentDismissed>(),
});

type AssignmentAttempted = {
  assessmentId: string;
  apprenticeId: string;
  laugh: Laugh;
  smile: Smile;
};

/** Sent when Trial 2, the assignment, has been measured in the browser. */
export const assignmentAttempted = eventType("assignment.attempted", {
  schema: staticSchema<AssignmentAttempted>(),
});

type AttemptRejected = {
  assessmentId: string;
  apprenticeId: string;
  /** What the assignment measures. */
  trait: Trait;
  /** Straight from the browser. */
  laugh?: unknown;
  smile?: unknown;
};

/** Sent when Trial 2 can't be graded. The scorer isn't listening for this, so it goes on waiting. */
export const attemptRejected = eventType("attempt.rejected", {
  schema: staticSchema<AttemptRejected>(),
});

type CertificateIssued = {
  assessmentId: string;
  apprenticeId: string;
  deadpanScore: number;
  /** Out of 70. */
  straightFacePoints: number;
  /** Out of 30. */
  laughterPoints: number;
  verdict: string;
  keptStraightFace: boolean;
  /** The Technician's note, shown during the countdown. */
  tip: string;
};

/** Sent when the Review Board has reached its verdict. Carries all that its listeners need. */
export const certificateIssued = eventType("certificate.issued", {
  schema: staticSchema<CertificateIssued>(),
});

type RetakeStartedEarly = {
  assessmentId: string;
  apprenticeId: string;
};

/** Sent when the trainee is ready for Trial 2 before the countdown is over. */
export const retakeStartedEarly = eventType("retake.started-early", {
  schema: staticSchema<RetakeStartedEarly>(),
});
