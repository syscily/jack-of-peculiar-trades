import type { Laugh } from "./types";

/** The part of a laugh that can be measured without knowing what made the sound. */
export type Loudness = Omit<Laugh, "laughConfidence" | "heardInstead">;

/** One reading from the microphone, taken every FRAME_MS. */
export type Frame = { rmsDb: number; peakDb: number; pitchHz: number | null };

export const FRAME_MS = 50;

const SILENCE_DB = -100;
/** Laughs with fewer pitched frames than this have no clear note. */
const FEWEST_PITCHED_FRAMES = 5;

/** Boils one short slice of sound down to three numbers. */
export function measureFrame(samples: Float32Array, sampleRate: number): Frame {
  let sumOfSquares = 0;
  let peak = 0;
  for (const sample of samples) {
    sumOfSquares += sample * sample;
    peak = Math.max(peak, Math.abs(sample));
  }
  return {
    rmsDb: toDb(Math.sqrt(sumOfSquares / samples.length)),
    peakDb: toDb(peak),
    pitchHz: measurePitch(samples, sampleRate),
  };
}

/** The note, from 80 to 1600 Hz, or null if there is no clear one. Finds how far the sound must shift to line up with itself. */
export function measurePitch(samples: Float32Array, sampleRate: number): number | null {
  const shortest = Math.floor(sampleRate / 1600);
  const longest = Math.min(Math.ceil(sampleRate / 80), samples.length >> 1);
  const match = (shift: number) => {
    let product = 0;
    let energy = 0;
    for (let i = 0; i + shift < samples.length; i++) {
      product += samples[i] * samples[i + shift];
      energy += samples[i] ** 2 + samples[i + shift] ** 2;
    }
    return energy === 0 ? 0 : (2 * product) / energy;
  };
  const matches = Array.from({ length: longest - shortest + 1 }, (_, i) => match(shortest + i));

  // Any sound matches itself when barely shifted, so skip past that first slope.
  let start = 0;
  while (matches[start + 1] <= matches[start]) start++;
  const best = Math.max(...matches.slice(start));
  if (best < 0.8) return null;

  // Two whole waves line up as well as one, so take the first good match and climb to its top.
  let peak = matches.findIndex((value, i) => i >= start && value >= best * 0.9);
  while (matches[peak + 1] > matches[peak]) peak++;
  return Math.round(sampleRate / (shortest + peak));
}

/** Amplitude (0 to 1) in decibels, where 0 is the loudest possible and -100 is silence. */
export function toDb(amplitude: number): number {
  if (amplitude <= 0) return SILENCE_DB;
  return Math.min(0, Math.max(SILENCE_DB, 20 * Math.log10(amplitude)));
}

/** How loud the room is by itself. The median, so one cough doesn't count. */
export function roomLoudness(frames: Frame[]): number {
  if (frames.length === 0) return SILENCE_DB;
  return median(frames.map((frame) => frame.rmsDb));
}

/** From here up, it's loud enough to be the laugh. The -30 cap forgives apprentices who start during the countdown. */
export function laughLine(roomDb: number): number {
  return Math.max(-50, Math.min(roomDb, -30) + 8);
}

/** Measures the laugh: only the parts clearly louder than the room count. */
export function measureLaugh(frames: Frame[], takeMs: number, roomDb: number): Loudness {
  const threshold = laughLine(roomDb);
  const laughing = frames.filter((frame) => frame.rmsDb >= threshold);
  // Keeps the real peak, so a loud room isn't mistaken for silence.
  if (laughing.length === 0) return { durationMs: 0, loudDb: SILENCE_DB, peakDb: loudestPeak(frames), pitchHz: null };

  // The loudest second in total, not the average: in a louder laugh more of each "ha" fading away gets counted, and
  // that would drag an average down.
  const framesPerSecond = Math.ceil((frames.length * 1000) / takeMs);
  const loudest = laughing.map((frame) => frame.rmsDb).sort((a, b) => b - a).slice(0, framesPerSecond);
  const meanPower = loudest.reduce((sum, db) => sum + 10 ** (db / 10), 0) / loudest.length;
  const pitches = laughing.flatMap((frame) => frame.pitchHz ?? []);
  return {
    durationMs: Math.round((laughing.length / frames.length) * takeMs),
    loudDb: round(10 * Math.log10(meanPower)),
    peakDb: loudestPeak(laughing),
    pitchHz: pitches.length < FEWEST_PITCHED_FRAMES ? null : median(pitches),
  };
}

function loudestPeak(frames: Frame[]): number {
  return round(Math.max(SILENCE_DB, ...frames.map((frame) => frame.peakDb)));
}

function median(values: number[]): number {
  return values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}
