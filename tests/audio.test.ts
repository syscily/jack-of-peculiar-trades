import { describe, expect, it } from "vitest";
import {
  countBursts,
  detectPitch,
  extractFeatures,
  isFeatures,
  median,
  onsetSharpness,
  rms,
  semitoneSpread,
  toDb,
} from "@/lib/audio";

const RATE = 16000;

/** Builds a test signal: a list of [seconds, frequency or 0 for silence, amplitude]. */
function signal(parts: [number, number, number][]): Float32Array {
  const total = parts.reduce((sum, [sec]) => sum + Math.round(sec * RATE), 0);
  const out = new Float32Array(total);
  let offset = 0;
  for (const [sec, hz, amp] of parts) {
    const n = Math.round(sec * RATE);
    for (let i = 0; i < n; i++) out[offset + i] = hz ? amp * Math.sin((2 * Math.PI * hz * i) / RATE) : 0;
    offset += n;
  }
  return out;
}

describe("loudness helpers", () => {
  it("measures a full-scale sine at about -3 dB RMS", () => {
    expect(toDb(rms(signal([[0.5, 440, 1]])))).toBeCloseTo(-3.01, 1);
  });

  it("floors silence at -100 dB", () => {
    expect(toDb(0)).toBe(-100);
  });
});

describe("detectPitch", () => {
  it.each([110, 220, 440, 880])("hears a %i Hz tone", (hz) => {
    const window = signal([[0.04, hz, 0.5]]);
    expect(detectPitch(window, RATE)).toBeCloseTo(hz, -0.5); // within ~1.5 Hz
  });

  it("hears nothing in silence", () => {
    expect(detectPitch(new Float32Array(640), RATE)).toBeNull();
  });
});

describe("bursts and onsets", () => {
  it("counts separate bursts, ignoring tiny gaps", () => {
    const on = Array(10).fill(true);
    const shortGap = Array(3).fill(false);
    const longGap = Array(20).fill(false);
    expect(countBursts([...on, longGap, ...on, ...shortGap, ...on].flat())).toBe(2);
  });

  it("measures the biggest rise within 50 ms", () => {
    expect(onsetSharpness([-80, -80, -80, -80, -80, -80, -20, -20])).toBe(60);
  });
});

describe("pitch statistics", () => {
  it("finds the middle value", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });

  it("measures no wobble for a perfectly steady note", () => {
    expect(semitoneSpread([220, 220, 220], 220)).toBe(0);
  });

  it("measures one semitone of wobble", () => {
    const up = 220 * 2 ** (1 / 12);
    const down = 220 * 2 ** (-1 / 12);
    expect(semitoneSpread([up, down], 220)).toBeCloseTo(1, 5);
  });
});

describe("extractFeatures", () => {
  it("measures a steady hum in the middle of silence", () => {
    const features = extractFeatures(
      signal([
        [0.5, 0, 0],
        [1.5, 220, 0.3],
        [0.5, 0, 0],
      ]),
      RATE,
    );
    expect(features.durationSec).toBeCloseTo(1.5, 1);
    expect(features.medianPitchHz).toBeCloseTo(220, -1);
    expect(features.pitchWobble).toBeLessThan(0.1);
    expect(features.bursts).toBe(1);
    expect(features.avgDb).toBeCloseTo(toDb(0.3 / Math.SQRT2), 0);
  });

  it("counts three claps", () => {
    const clap: [number, number, number] = [0.05, 1500, 0.8];
    const gap: [number, number, number] = [0.4, 0, 0];
    const features = extractFeatures(signal([gap, clap, gap, clap, gap, clap, gap]), RATE);
    expect(features.bursts).toBe(3);
    expect(features.onsetSharpnessDb).toBeGreaterThan(40);
  });

  it("returns valid features for pure silence", () => {
    const features = extractFeatures(new Float32Array(RATE), RATE);
    expect(isFeatures(features)).toBe(true);
    expect(features.medianPitchHz).toBeNull();
  });
});

describe("isFeatures", () => {
  it("rejects anything that isn't a full set of numbers", () => {
    expect(isFeatures(null)).toBe(false);
    expect(isFeatures({ durationSec: "long" })).toBe(false);
  });
});
