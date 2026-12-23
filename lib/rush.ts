import type { Practice } from "./practice";

/*
 * "Send a rush" fills a line of its own with empty test sessions, then puts one real session at the back of it.
 *
 * A fresh line lets limit + burst = 25 in together, then one every 3 seconds. After 29 test sessions, the real one is
 * 30th: 5 turns of 3 seconds is 15, less the second it was held back. So it waits about 14 seconds.
 */
export const TEST_SESSIONS = 29;

/** Sent at the same moment, the real session can start before the tests have lined up. */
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

/** Same priority facts as the real session, or one could overtake the other. Its own trainee, or each would cancel the last. */
export function testSessions(lane: string, practice: Practice) {
  return Array.from({ length: TEST_SESSIONS }, () => ({
    assessmentId: crypto.randomUUID(),
    apprenticeId: crypto.randomUUID(),
    firstAttempt: false,
    ...practice,
    lane,
    isTest: true,
  }));
}
