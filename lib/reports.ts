import { type Frame, measureLaugh, roomLoudness } from "./audio";
import { type Hearing, UNVERIFIED } from "./laughter";
import { TAKE_MS } from "./scoring";
import type { Take } from "./senses";
import { biggestSmile } from "./smile";
import { latestReading } from "./timeline";
import type { Evidence, LaughReport } from "./types";

const REPORT_MS = 1000;

/** This long without a report means the laugh is over. finish-laugh's debounce, and what the log says of it. */
export const QUIET_S = 2;

/** Measures a take, or as much of it as has happened. */
export function measureTake({ frames, smileTimeline }: Take, room: Frame[], ms: number, hearing: Hearing): Evidence {
  return {
    laugh: { ...measureLaugh(frames, ms, roomLoudness(room)), ...hearing },
    smile: { maxSmile: biggestSmile(smileTimeline).smile, smileTimeline },
  };
}

/** Covers everything so far, not just the latest second. The sound is only classified after the take. */
export function reportSoFar(take: Take, room: Frame[], elapsedMs: number): LaughReport {
  const ms = Math.min(TAKE_MS, elapsedMs);
  const reading = latestReading(take, ms, TAKE_MS);
  return { elapsedMs: ms, isFinal: false, reading, ...measureTake(take, room, ms, UNVERIFIED) };
}

export function finalReport(take: Take, room: Frame[], hearing: Hearing): LaughReport {
  const reading = latestReading(take, TAKE_MS, TAKE_MS);
  return { elapsedMs: TAKE_MS, isFinal: true, reading, ...measureTake(take, room, TAKE_MS, hearing) };
}

/** Sends a report every second, one at a time. Stopping waits for the last to land, so it can't overtake the final one. */
export function reportEverySecond(send: () => Promise<void>): () => Promise<void> {
  let inFlight: Promise<void> | null = null;
  const timer = setInterval(() => {
    // A lost report doesn't matter: another is a second away.
    inFlight ??= send()
      .catch(() => {})
      .finally(() => {
        inFlight = null;
      });
  }, REPORT_MS);

  return async () => {
    clearInterval(timer);
    await inFlight;
  };
}

type Submission = { assessmentId: string; apprenticeId: string; laugh: unknown; smile: unknown };

/** What the Review Board gets from the last report, final or not. It decides for itself whether that can be graded. */
export function finalTake({ assessmentId, apprenticeId, laugh, smile }: Submission): Submission {
  return { assessmentId, apprenticeId, laugh: laugh ? { ...UNKNOWN, ...laugh } : null, smile: restoreTimeline(smile) };
}

/** Debounce drops fields that are null, so "no clear pitch" would arrive looking like missing data. */
const UNKNOWN = { pitchHz: null, ...UNVERIFIED };

/**
 * With no face ever in view the timeline is empty, and on Inngest Cloud debounce doesn't hand an empty list back as one.
 * Missing, null or {}, it means the same. Anything else is left for the check to turn away.
 */
function restoreTimeline(smile: unknown): unknown {
  if (typeof smile !== "object" || smile === null) return null;
  const { smileTimeline } = smile as { smileTimeline?: unknown };
  const isEmpty = smileTimeline == null || (typeof smileTimeline === "object" && Object.keys(smileTimeline).length === 0);
  return isEmpty ? { ...smile, smileTimeline: [] } : smile;
}
