import type { Evidence, Laugh, Reading, Smile } from "./types";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** The laugh and smile the browser sent, or null if anything is missing or malformed. */
export function readEvidence(sent: { laugh?: unknown; smile?: unknown } | null): Evidence | null {
  if (!isLaugh(sent?.laugh) || !isSmile(sent.smile)) return null;
  const { durationMs, loudDb, peakDb, pitchHz, laughConfidence, heardInstead } = sent.laugh;
  const { maxSmile, smileTimeline } = sent.smile;
  // Copied field by field, so nothing extra rides along.
  return {
    laugh: { durationMs, loudDb, peakDb, pitchHz, laughConfidence, heardInstead },
    smile: { maxSmile, smileTimeline: smileTimeline.map(({ atMs, smile }) => ({ atMs, smile })) },
  };
}

/** One point for the timeline, or null if it's malformed. */
export function readReading(sent: unknown): Reading | null {
  if (typeof sent !== "object" || sent === null) return null;
  const { elapsedMs, laugh, smile, smiledAtMs } = sent as Record<string, unknown>;
  if (!isBetween(elapsedMs, 0, 10_000) || !isBetween(laugh, 0, 1)) return null;
  return {
    elapsedMs,
    laugh,
    ...(isBetween(smile, 0, 1) && { smile }),
    ...(isBetween(smiledAtMs, 0, 10_000) && { smiledAtMs }),
  };
}

/** Checks that numbers from the browser are ones a microphone could have measured. */
function isLaugh(value: unknown): value is Laugh {
  if (typeof value !== "object" || value === null) return false;
  const { durationMs, loudDb, peakDb, pitchHz, laughConfidence, heardInstead } = value as Record<string, unknown>;
  return (
    isBetween(durationMs, 0, 10_000) &&
    isBetween(loudDb, -100, 0) &&
    isBetween(peakDb, -100, 0) &&
    (pitchHz === null || isBetween(pitchHz, 50, 2000)) &&
    (laughConfidence === null || isBetween(laughConfidence, 0, 1)) &&
    (heardInstead === null || (typeof heardInstead === "string" && heardInstead.length <= 80))
  );
}

function isSmile(value: unknown): value is Smile {
  if (typeof value !== "object" || value === null) return false;
  const { maxSmile, smileTimeline } = value as Record<string, unknown>;
  return (
    isBetween(maxSmile, 0, 1) &&
    Array.isArray(smileTimeline) &&
    smileTimeline.length <= 200 &&
    smileTimeline.every((reading) => isBetween(reading?.atMs, 0, 10_000) && isBetween(reading?.smile, 0, 1))
  );
}

function isBetween(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && value >= min && value <= max;
}
