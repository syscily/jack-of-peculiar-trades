import { isLaughter, mightBeLaughter } from "./laughter";
import { faceTime } from "./smile";
import type { Evidence, Laugh } from "./types";
import { readEvidence } from "./validate";

export const TAKE_MS = 5000;

/** The Deadpan Score is out of 100: mostly for not smiling, the rest for laughing. */
export const FACE_POINTS = 70;
export const LAUGH_POINTS = 30;
export const SPEECH_CAP = 50;

const QUIETEST_DB = -50;
const LOUDEST_DB = -20;
/** YAMNet is rarely surer than this, even about a hearty laugh, so this earns full marks. */
const FULL_CONFIDENCE = 0.5;

const SILENCE = "Silence is not a laugh.";

type Inspection = { evidence: Evidence; reason: null } | { evidence: null; reason: string };

/** Checks everything the browser sent, trusting none of it. A reason means this take can never be graded. */
export function inspectEvidence(sent: { laugh?: unknown; smile?: unknown } | null): Inspection {
  const evidence = readEvidence(sent);
  if (!evidence) return { evidence, reason: "Part of that take went missing. The guild can't grade what never arrived." };
  const reason = reasonToDismiss(evidence);
  return reason ? { evidence: null, reason } : { evidence, reason: null };
}

function reasonToDismiss({ laugh, smile }: Evidence): string | null {
  if (laugh.peakDb < -45) return SILENCE;
  if (!mightBeLaughter(laugh)) {
    const heard = laugh.heardInstead ? `sounded like ${laugh.heardInstead.toLowerCase()}` : "didn't sound like a laugh";
    return `That ${heard}. The guild only grades laughter.`;
  }
  // After the check above: music that never stops counts as the room, which leaves no laugh to measure.
  if (laugh.durationMs < 200) return SILENCE;
  if (faceTime(smile.smileTimeline) < TAKE_MS / 2) {
    return "We need to see you not smiling. Please keep your face in view.";
  }
  return null;
}

/**
 * How sure the panel is that it was a laugh, from 0 to 1. A recognized laugh gets at least half, because YAMNet is
 * shy about real ones, and one that sounded like speech gets nothing. Goes by loudness if YAMNet couldn't run.
 */
export function laughCertainty(laugh: Laugh): number {
  if (laugh.laughConfidence === null) return round(clamp((laugh.loudDb - QUIETEST_DB) / (LOUDEST_DB - QUIETEST_DB)));
  return isLaughter(laugh) ? round(0.5 + clamp(laugh.laughConfidence / FULL_CONFIDENCE) / 2) : 0;
}

/** Points for a straight face, out of 70. */
export function facePoints(maxSmile: number): number {
  return Math.round(FACE_POINTS * (1 - clamp(maxSmile)));
}

/** Points for laughing, out of 30. */
export function laughPoints(certainty: number): number {
  return Math.round(LAUGH_POINTS * clamp(certainty));
}

/** The two added together, from 0 to 1. Talking with a straight face shouldn't score well, so speech is capped. */
export function deadpanScore(certainty: number, maxSmile: number): number {
  const points = facePoints(maxSmile) + laughPoints(certainty);
  return (certainty === 0 ? Math.min(points, SPEECH_CAP) : points) / 100;
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
