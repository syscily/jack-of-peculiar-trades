import type { Features } from "./types";

/*
 * Turns one recording (raw samples from the browser) into a handful of numbers.
 * Everything here is plain math on a Float32Array, so it runs in tests too.
 *
 * We slice the sound into short frames (20 ms long, every 10 ms), measure each
 * frame, then summarize. "Active" frames are the ones clearly louder than the
 * room's background hiss.
 */

const FRAME_SEC = 0.02;
const HOP_SEC = 0.01;
const PITCH_WINDOW_SEC = 0.04; // long enough to hold two periods of a low 70 Hz hum
const MIN_PITCH_HZ = 70;
const MAX_PITCH_HZ = 1000;
const SILENCE_DB = -100;

export function extractFeatures(samples: Float32Array, sampleRate: number): Features {
  const frameDb = frameLoudness(samples, sampleRate);
  const active = activeFrames(frameDb);
  const activeIndexes = active.flatMap((isActive, i) => (isActive ? [i] : []));

  const durationSec = activeIndexes.length
    ? (activeIndexes[activeIndexes.length - 1] - activeIndexes[0]) * HOP_SEC + FRAME_SEC
    : 0;

  const pitches = activeIndexes
    .filter((i) => i % 2 === 0) // every 20 ms is plenty
    .map((i) => {
      const start = Math.round(i * HOP_SEC * sampleRate);
      const window = samples.subarray(start, start + Math.round(PITCH_WINDOW_SEC * sampleRate));
      return detectPitch(window, sampleRate);
    })
    .filter((hz): hz is number => hz !== null);

  const medianPitchHz = pitches.length >= 3 ? median(pitches) : null;

  return {
    durationSec: round(durationSec),
    avgDb: round(averageDb(activeIndexes.map((i) => frameDb[i]))),
    peakDb: round(toDb(peak(samples))),
    medianPitchHz: medianPitchHz === null ? null : round(medianPitchHz),
    pitchWobble: medianPitchHz === null ? null : round(semitoneSpread(pitches, medianPitchHz)),
    bursts: countBursts(active),
    onsetSharpnessDb: round(onsetSharpness(frameDb)),
  };
}

// --- Loudness ----------------------------------------------------------------

export function rms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (const s of samples) sum += s * s;
  return Math.sqrt(sum / samples.length);
}

export function peak(samples: Float32Array): number {
  let max = 0;
  for (const s of samples) max = Math.max(max, Math.abs(s));
  return max;
}

/** Amplitude (0..1) to decibels relative to full scale. Silence floors at -100 dB. */
export function toDb(amplitude: number): number {
  return amplitude > 0 ? Math.max(SILENCE_DB, 20 * Math.log10(amplitude)) : SILENCE_DB;
}

/** Loudness of each 20 ms frame, one every 10 ms. */
export function frameLoudness(samples: Float32Array, sampleRate: number): number[] {
  const size = Math.round(FRAME_SEC * sampleRate);
  const hop = Math.round(HOP_SEC * sampleRate);
  const db: number[] = [];
  for (let start = 0; start + size <= samples.length; start += hop) {
    db.push(toDb(rms(samples.subarray(start, start + size))));
  }
  return db;
}

/** A frame is active when it is well above the background and not lost far below the loudest moment. */
export function activeFrames(frameDb: number[]): boolean[] {
  if (frameDb.length === 0) return [];
  const loudest = Math.max(...frameDb);
  const background = percentile(frameDb, 0.1);
  const threshold = Math.max(background + 10, loudest - 40, -60);
  return frameDb.map((db) => db >= threshold);
}

/** Average of the frames' power, back in dB (so loud frames count as loud). */
function averageDb(dbs: number[]): number {
  if (dbs.length === 0) return SILENCE_DB;
  const meanPower = dbs.reduce((sum, db) => sum + 10 ** (db / 10), 0) / dbs.length;
  return Math.max(SILENCE_DB, 10 * Math.log10(meanPower));
}

// --- Bursts and onsets -------------------------------------------------------

/** Counts separate sounds: a new burst needs at least 60 ms of quiet before it. */
export function countBursts(active: boolean[], minGapFrames = 6): number {
  let bursts = 0;
  let quietRun = Number.POSITIVE_INFINITY;
  for (const isActive of active) {
    if (isActive) {
      if (quietRun >= minGapFrames) bursts++;
      quietRun = 0;
    } else {
      quietRun++;
    }
  }
  return bursts;
}

/** The biggest jump in loudness within 50 ms (five hops). A gasp or a clap jumps fast. */
export function onsetSharpness(frameDb: number[], spanFrames = 5): number {
  let sharpest = 0;
  for (let i = 0; i + spanFrames < frameDb.length; i++) {
    sharpest = Math.max(sharpest, frameDb[i + spanFrames] - frameDb[i]);
  }
  return sharpest;
}

// --- Pitch (simple autocorrelation) -------------------------------------------

/**
 * Finds the pitch of a short window by sliding it against itself: the shift
 * where it lines up best is one period. Returns null if nothing repeats clearly.
 */
export function detectPitch(window: Float32Array, sampleRate: number): number | null {
  const minLag = Math.floor(sampleRate / MAX_PITCH_HZ);
  const maxLag = Math.min(Math.ceil(sampleRate / MIN_PITCH_HZ), Math.floor(window.length / 2));
  if (maxLag <= minLag) return null;

  const scores: number[] = [];
  for (let lag = minLag; lag <= maxLag; lag++) scores.push(similarity(window, lag));

  const best = Math.max(...scores);
  if (best < 0.8) return null;

  // Take the first strong peak, so we don't mistake two periods for one (an octave too low).
  for (let k = 1; k < scores.length - 1; k++) {
    const isPeak = scores[k] >= scores[k - 1] && scores[k] >= scores[k + 1];
    if (isPeak && scores[k] >= 0.9 * best) {
      return sampleRate / (minLag + k + parabolicOffset(scores[k - 1], scores[k], scores[k + 1]));
    }
  }
  return null;
}

/** How alike the window is with itself shifted by `lag` samples (-1..1). */
function similarity(window: Float32Array, lag: number): number {
  const n = window.length - lag;
  let cross = 0;
  let energyA = 0;
  let energyB = 0;
  for (let i = 0; i < n; i++) {
    cross += window[i] * window[i + lag];
    energyA += window[i] * window[i];
    energyB += window[i + lag] * window[i + lag];
  }
  return energyA && energyB ? cross / Math.sqrt(energyA * energyB) : 0;
}

/** Refines a peak to between-sample accuracy by fitting a parabola through three points. */
function parabolicOffset(left: number, center: number, right: number): number {
  const denominator = left - 2 * center + right;
  return denominator === 0 ? 0 : (0.5 * (left - right)) / denominator;
}

/** Standard deviation of each pitch's distance from the median, in semitones. */
export function semitoneSpread(pitches: number[], medianHz: number): number {
  const semitones = pitches.map((hz) => 12 * Math.log2(hz / medianHz));
  const mean = semitones.reduce((a, b) => a + b, 0) / semitones.length;
  return Math.sqrt(semitones.reduce((sum, s) => sum + (s - mean) ** 2, 0) / semitones.length);
}

// --- Small helpers -------------------------------------------------------------

export function median(values: number[]): number {
  return percentile(values, 0.5);
}

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const index = (sorted.length - 1) * p;
  const low = Math.floor(index);
  const high = Math.ceil(index);
  return sorted[low] + (sorted[high] - sorted[low]) * (index - low);
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Checks numbers arriving from the browser before they reach the guild. */
export function isFeatures(value: unknown): value is Features {
  if (typeof value !== "object" || value === null) return false;
  const f = value as Record<string, unknown>;
  const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
  const numOrNull = (v: unknown) => v === null || num(v);
  return (
    num(f.durationSec) &&
    num(f.avgDb) &&
    num(f.peakDb) &&
    numOrNull(f.medianPitchHz) &&
    numOrNull(f.pitchWobble) &&
    num(f.bursts) &&
    num(f.onsetSharpnessDb)
  );
}
