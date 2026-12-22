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
  laugh: Laugh;
  smile: Smile | null;
};

/** Sent when the laugh has been measured in the browser. */
export const evidenceSubmitted = eventType("evidence.submitted", {
  schema: staticSchema<EvidenceSubmitted>(),
});

type CertificateIssued = {
  assessmentId: string;
  apprenticeId: string;
  deadpanScore: number;
  verdict: string;
};

/** Sent when the panel has reached its verdict. */
export const certificateIssued = eventType("certificate.issued", {
  schema: staticSchema<CertificateIssued>(),
});
