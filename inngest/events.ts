import { eventType, staticSchema } from "inngest";
import type { Laugh, Smile } from "@/lib/types";

type AssessmentStarted = {
  assessmentId: string;
  apprenticeId: string;
  firstAttempt: boolean;
};

/** Sent when the apprentice presses Start. */
export const assessmentStarted = eventType("assessment.started", {
  schema: staticSchema<AssessmentStarted>(),
});

type EvidenceSubmitted = {
  assessmentId: string;
  apprenticeId: string;
  /** Straight from the browser. The check-evidence step decides whether to believe it. */
  laugh: unknown;
  smile: unknown;
};

/** Sent when the laugh has been measured in the browser. */
export const evidenceSubmitted = eventType("evidence.submitted", {
  schema: staticSchema<EvidenceSubmitted>(),
});

type AssignmentAttempted = {
  assessmentId: string;
  apprenticeId: string;
  laugh: Laugh;
  smile: Smile;
};

/** Sent when take 2, the assignment, has been measured in the browser. */
export const assignmentAttempted = eventType("assignment.attempted", {
  schema: staticSchema<AssignmentAttempted>(),
});

type CertificateIssued = {
  assessmentId: string;
  apprenticeId: string;
  deadpanScore: number;
  verdict: string;
  /** What take 2 asks for, such as "louder". */
  direction: string;
};

/** Sent when the panel has reached its verdict. */
export const certificateIssued = eventType("certificate.issued", {
  schema: staticSchema<CertificateIssued>(),
});

type RetakeStartedEarly = {
  assessmentId: string;
  apprenticeId: string;
};

/** Sent when the apprentice is ready for take 2 before halftime is over. */
export const retakeStartedEarly = eventType("retake.started-early", {
  schema: staticSchema<RetakeStartedEarly>(),
});
