import type { Practice } from "./practice";

/*
 * "Send a rush" fills a line of its own with decoy trainees, then puts one real trainee at the back of it.
 *
 * A fresh line lets limit + burst = 25 in together, then one every 3 seconds. After 29 decoys, the real trainee is 30th:
 * 5 turns of 3 seconds is 15, less the second they were held back. So they wait about 14 seconds.
 */
export const DECOYS = 29;

/** Sent at the same moment, the real trainee could be let in before the decoys have lined up. */
export const HEAD_START_MS = 1000;

export const LIMITS = {
  perBrowserSeconds: 60 * 60,
  everyone: { perMinute: 3, perDay: 30 },
};

export type RushClaim = "granted" | "already sent" | "too many";

export const REFUSALS: Record<Exclude<RushClaim, "granted">, string> = {
  "already sent": "One rush per hour. The waiting area is still being tidied from your last one.",
  "too many": "The Lab has staged enough rushes for now. Please try again later.",
};

/** The throttle lane for one trainee's rush. */
export const laneOf = (assessmentId: string) => `rush-${assessmentId}`;

/** Same priority facts as the real trainee, or one could overtake the other. Its own id, or each would cancel the last. */
export function decoys(lane: string, practice: Practice) {
  return Array.from({ length: DECOYS }, () => ({
    assessmentId: crypto.randomUUID(),
    apprenticeId: crypto.randomUUID(),
    firstAttempt: false,
    ...practice,
    lane,
    isDecoy: true,
  }));
}

/** How many decoys are still waiting, once this many have been let in. */
export const decoysAhead = (admitted: number) => Math.max(0, DECOYS - admitted);
