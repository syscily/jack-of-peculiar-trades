import { eventType, staticSchema } from "inngest";
import type { Features } from "@/lib/types";

export type AttemptSubmitted = {
  attemptId: string;
  apprenticeId: string;
  trade: string;
  features: Features;
  /** Demo only: make the coach fail twice before answering. */
  flakyCoach: boolean;
};

export const attemptSubmitted = eventType("attempt.submitted", {
  schema: staticSchema<AttemptSubmitted>(),
});
