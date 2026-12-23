import type { Evidence, Laugh, Reading, Smile } from "./types";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

export type SentEvidence = { laugh?: unknown; smile?: unknown } | null;

/** The laugh and smile the browser sent. Throws an error naming the first thing that's missing or malformed. */
export function parseEvidence(sent: SentEvidence): Evidence {
  return { laugh: parseLaugh(sent?.laugh), smile: parseSmile(sent?.smile) };
}

/** The same, or null if anything is wrong with it. */
export function readEvidence(sent: SentEvidence): Evidence | null {
  return faultIn(sent) ? null : parseEvidence(sent);
}

/** What's wrong with what the browser sent, if anything. */
export function faultIn(sent: SentEvidence): unknown {
  try {
    parseEvidence(sent);
  } catch (error) {
    return error;
  }
}

/** One point for the timeline, or null if it's malformed. */
export function readReading(sent: unknown): Reading | null {
  if (typeof sent !== "object" || sent === null) return null;
  const { elapsedMs, laugh, smile, mouth, smiledAtMs } = sent as Record<string, unknown>;
  if (!isBetween(elapsedMs, 0, 10_000) || !isBetween(laugh, 0, 1)) return null;
  return {
    elapsedMs,
    laugh,
    ...(isBetween(smile, 0, 1) && { smile }),
    ...(isBetween(mouth, 0, 1) && { mouth }),
    ...(isBetween(smiledAtMs, 0, 10_000) && { smiledAtMs }),
  };
}

/** Checks that these are numbers a microphone could have measured. Copies field by field, so nothing extra rides along. */
function parseLaugh(value: unknown): Laugh {
  const { durationMs, loudDb, peakDb, pitchHz, laughConfidence, heardInstead } = fieldsOf(value, "laugh");
  check(isBetween(durationMs, 0, 10_000), "laugh.durationMs");
  check(isBetween(loudDb, -100, 0), "laugh.loudDb");
  check(isBetween(peakDb, -100, 0), "laugh.peakDb");
  check(pitchHz === null || isBetween(pitchHz, 50, 2000), "laugh.pitchHz");
  check(laughConfidence === null || isBetween(laughConfidence, 0, 1), "laugh.laughConfidence");
  check(heardInstead === null || (typeof heardInstead === "string" && heardInstead.length <= 80), "laugh.heardInstead");
  return { durationMs, loudDb, peakDb, pitchHz, laughConfidence, heardInstead };
}

function parseSmile(value: unknown): Smile {
  const { maxSmile, smileTimeline } = fieldsOf(value, "smile");
  check(isBetween(maxSmile, 0, 1), "smile.maxSmile");
  check(Array.isArray(smileTimeline) && smileTimeline.length <= 200, "smile.smileTimeline");
  return {
    maxSmile,
    smileTimeline: smileTimeline.map((reading, i) => {
      const { atMs, smile, mouth } = fieldsOf(reading, `smile.smileTimeline[${i}]`);
      check(isBetween(atMs, 0, 10_000) && isBetween(smile, 0, 1), `smile.smileTimeline[${i}]`);
      check(mouth === undefined || isBetween(mouth, 0, 1), `smile.smileTimeline[${i}].mouth`);
      return { atMs, smile, ...(mouth !== undefined && { mouth }) };
    }),
  };
}

function fieldsOf(value: unknown, name: string): Record<string, unknown> {
  check(typeof value === "object" && value !== null, name);
  return value as Record<string, unknown>;
}

function check(isValid: boolean, name: string): asserts isValid {
  if (!isValid) throw new Error(`${name} is missing or impossible`);
}

function isBetween(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && value >= min && value <= max;
}
