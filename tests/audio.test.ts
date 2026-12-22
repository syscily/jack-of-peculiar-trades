import { describe, expect, it } from "vitest";
import { type Frame, measureFrame, measureLaugh, roomLoudness, toDb } from "@/lib/audio";

const frames = (count: number, rmsDb: number): Frame[] =>
  Array.from({ length: count }, () => ({ rmsDb, peakDb: rmsDb + 6 }));

describe("measureFrame", () => {
  it("measures a full-scale sine wave at -3 dB, peaking at 0", () => {
    const sine = Float32Array.from({ length: 4800 }, (_, i) => Math.sin((2 * Math.PI * 100 * i) / 4800));
    const frame = measureFrame(sine);
    expect(frame.rmsDb).toBeCloseTo(-3.01, 1);
    expect(frame.peakDb).toBeCloseTo(0, 1);
  });

  it("calls silence -100 dB, and never goes above 0", () => {
    expect(measureFrame(new Float32Array(100))).toEqual({ rmsDb: -100, peakDb: -100 });
    expect(toDb(1.5)).toBe(0);
  });
});

describe("roomLoudness", () => {
  it("ignores a single cough", () => {
    expect(roomLoudness([...frames(9, -60), ...frames(1, -10)])).toBe(-60);
  });
});

describe("measureLaugh", () => {
  it("counts only the laughing part of the take", () => {
    const laugh = measureLaugh([...frames(40, -70), ...frames(60, -25)], 5000, -70);
    expect(laugh).toEqual({ durationMs: 3000, avgDb: -25, peakDb: -19 });
  });

  it("doesn't mistake a noisy room for a laugh", () => {
    expect(measureLaugh(frames(100, -40), 5000, -41).durationMs).toBe(0);
  });

  it("still hears a laugh that started during the countdown", () => {
    expect(measureLaugh(frames(100, -20), 5000, -20).durationMs).toBe(5000);
  });

  it("hears nothing in silence", () => {
    expect(measureLaugh(frames(100, -100), 5000, -100)).toEqual({ durationMs: 0, avgDb: -100, peakDb: -100 });
  });
});
