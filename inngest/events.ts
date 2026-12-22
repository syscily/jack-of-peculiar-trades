import { eventType, invoke, staticSchema } from "inngest";
import type { Comparison, Dimension, Features } from "@/lib/types";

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

export type AttemptHeard = {
  attemptId: string;
  apprenticeId: string;
  trade: string;
};

/** Sent once an attempt passes inspection. Silent attempts never get this far. */
export const attemptHeard = eventType("attempt.heard", {
  schema: staticSchema<AttemptHeard>(),
});

export type AttemptAssessed = {
  attemptId: string;
  apprenticeId: string;
  trade: string;
};

/** Sent when an assessment is finished. The apprentice's practice period starts here. */
export const attemptAssessed = eventType("attempt.assessed", {
  schema: staticSchema<AttemptAssessed>(),
});

export type CoachRequest = {
  attemptId: string;
  trade: string;
  dimension: Dimension;
  comparison: Comparison;
  flakyCoach: boolean;
};

/** The coach can only be invoked by another function, never triggered by an event. */
export const coachInvoked = invoke(staticSchema<CoachRequest>());

export type NoteResponded = {
  attemptId: string;
  response: "accepted" | "contested";
};

/** Sent when the apprentice accepts or contests the coach's note. */
export const noteResponded = eventType("note.responded", {
  schema: staticSchema<NoteResponded>(),
});
