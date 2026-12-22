import { LAUGH_THRESHOLD } from "./laughter";
import { faceTime } from "./smile";
import type { Evidence, Laugh } from "./types";
import { readEvidence } from "./validate";

export const TAKE_MS = 5000;

/** Three seconds of solid laughter is plenty. */
const FULL_LAUGH_MS = 3000;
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
  // Null means the classifier couldn't run, which isn't the apprentice's fault.
  if (laugh.laughConfidence !== null && laugh.laughConfidence < LAUGH_THRESHOLD) {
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

/** How much of a laugh it was, from 0 to 1: half for sounding like one (or, failing that, loudness), half for staying power. */
export function laughStrength({ avgDb, durationMs, laughConfidence }: Laugh): number {
  const quality =
    laughConfidence === null
      ? clamp((avgDb - QUIETEST_DB) / (LOUDEST_DB - QUIETEST_DB))
      : clamp(laughConfidence / FULL_CONFIDENCE);
  const stamina = clamp(durationMs / FULL_LAUGH_MS);
  return round((quality + stamina) / 2);
}

/** A strong laugh with no smile scores 1. Smiling takes it away again. */
export function deadpanScore(strength: number, maxSmile: number): number {
  return round(strength * (1 - clamp(maxSmile)));
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
