import type { Laugh } from "./types";

/** One reading from the microphone, taken every FRAME_MS. */
export type Frame = { rmsDb: number; peakDb: number };

export const FRAME_MS = 50;

const SILENCE_DB = -100;

/** Boils one short slice of sound down to two numbers. */
export function measureFrame(samples: Float32Array): Frame {
  let sumOfSquares = 0;
  let peak = 0;
  for (const sample of samples) {
    sumOfSquares += sample * sample;
    peak = Math.max(peak, Math.abs(sample));
  }
  return { rmsDb: toDb(Math.sqrt(sumOfSquares / samples.length)), peakDb: toDb(peak) };
}

/** Amplitude (0 to 1) in decibels, where 0 is the loudest possible and -100 is silence. */
export function toDb(amplitude: number): number {
  if (amplitude <= 0) return SILENCE_DB;
  return Math.min(0, Math.max(SILENCE_DB, 20 * Math.log10(amplitude)));
}

/** How loud the room is by itself. The median, so one cough doesn't count. */
export function roomLoudness(frames: Frame[]): number {
  if (frames.length === 0) return SILENCE_DB;
  const sorted = frames.map((frame) => frame.rmsDb).sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/** Measures the laugh: only the parts clearly louder than the room count. */
export function measureLaugh(frames: Frame[], takeMs: number, roomDb: number): Laugh {
  // The -30 cap forgives apprentices who start laughing during the countdown.
  const threshold = Math.max(-50, Math.min(roomDb, -30) + 8);
  const laughing = frames.filter((frame) => frame.rmsDb >= threshold);
  if (laughing.length === 0) return { durationMs: 0, avgDb: SILENCE_DB, peakDb: SILENCE_DB };

  const meanPower = laughing.reduce((sum, frame) => sum + 10 ** (frame.rmsDb / 10), 0) / laughing.length;
  return {
    durationMs: Math.round((laughing.length / frames.length) * takeMs),
    avgDb: round(10 * Math.log10(meanPower)),
    peakDb: round(Math.max(...laughing.map((frame) => frame.peakDb))),
  };
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}
