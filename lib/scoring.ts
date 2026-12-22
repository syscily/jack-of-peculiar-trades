import { longestAbsence } from "./smile";
import type { Laugh, Smile } from "./types";

export const TAKE_MS = 5000;

/** Three seconds of solid laughter is plenty. */
const FULL_LAUGH_MS = 3000;
const QUIETEST_DB = -50;
const LOUDEST_DB = -20;
/** Looking away for longer than this would be a good way to hide a smile. */
const LONGEST_ABSENCE_MS = 1500;

/** Why the evidence can't be graded, or null if it can. Trying again won't change the answer. */
export function reasonToDismiss(laugh: Laugh, smile: Smile | null): string | null {
  if (laugh.durationMs < 200 || laugh.peakDb < -45) return "Silence is not a laugh.";
  if (!smile || longestAbsence(smile.smileTimeline, TAKE_MS) > LONGEST_ABSENCE_MS) {
    return "We need to see you not smiling. Please keep your face in view the whole time.";
  }
  return null;
}

/** How much of a laugh it was, from 0 to 1: half for loudness, half for staying power. */
export function laughStrength(laugh: Laugh): number {
  const loudness = clamp((laugh.avgDb - QUIETEST_DB) / (LOUDEST_DB - QUIETEST_DB));
  const stamina = clamp(laugh.durationMs / FULL_LAUGH_MS);
  return round((loudness + stamina) / 2);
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
