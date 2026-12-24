import type { Laugh } from "./types";

export const TAKE_MS = 5000;

/** The Deadpan Score is out of 100: mostly for not smiling, the rest for laughing. */
export const FACE_POINTS = 70;
export const LAUGH_POINTS = 30;

const QUIETEST_DB = -50;
const LOUDEST_DB = -20;
/** YAMNet is rarely surer than this, even about a hearty laugh, so this earns full marks. */
const FULL_CONFIDENCE = 0.5;

/**
 * How sure the Review Board is that it was a laugh, from 0 to 1. A recognized laugh gets at least half, because YAMNet is
 * shy about real ones. Goes by loudness if YAMNet couldn't run. Anything else was dismissed before it got here.
 */
export function laughCertainty(laugh: Laugh): number {
  if (laugh.laughConfidence === null) return round(clamp((laugh.loudDb - QUIETEST_DB) / (LOUDEST_DB - QUIETEST_DB)));
  return round(0.5 + clamp(laugh.laughConfidence / FULL_CONFIDENCE) / 2);
}

/** Points for a straight face, out of 70. */
export function facePoints(maxSmile: number): number {
  return Math.round(FACE_POINTS * (1 - clamp(maxSmile)));
}

/** Points for laughing, out of 30. */
export function laughPoints(certainty: number): number {
  return Math.round(LAUGH_POINTS * clamp(certainty));
}

/** The two added together, from 0 to 1. */
export function deadpanScore(certainty: number, maxSmile: number): number {
  return (facePoints(maxSmile) + laughPoints(certainty)) / 100;
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
