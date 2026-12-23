import { describe, expect, it } from "vitest";
import { type Frame, measureFrame, measureLaugh, measurePitch, roomLoudness, toDb } from "@/lib/audio";

const frames = (count: number, rmsDb: number, pitchHz: number | null = 300): Frame[] =>
  Array.from({ length: count }, () => ({ rmsDb, peakDb: rmsDb + 6, pitchHz }));

describe("measureFrame", () => {
  it("measures a full-scale sine wave at -3 dB, peaking at 0", () => {
    const sine = Float32Array.from({ length: 4800 }, (_, i) => Math.sin((2 * Math.PI * 100 * i) / 4800));
    const frame = measureFrame(sine, 4800);
    expect(frame.rmsDb).toBeCloseTo(-3.01, 1);
    expect(frame.peakDb).toBeCloseTo(0, 1);
  });

  it("calls silence -100 dB, and never goes above 0", () => {
    expect(measureFrame(new Float32Array(100), 48_000)).toEqual({ rmsDb: -100, peakDb: -100, pitchHz: null });
    expect(toDb(1.5)).toBe(0);
  });
});

describe("measurePitch", () => {
  const voice = (hz: number) =>
    Float32Array.from({ length: 2048 }, (_, i) => {
      const turn = (2 * Math.PI * hz * i) / 48_000;
      return Math.sin(turn) + 0.6 * Math.sin(2 * turn) + 0.4 * Math.sin(3 * turn);
    });

  it("finds the note, not one of its overtones", () => {
    for (const hz of [100, 180, 300, 440, 800]) {
      expect(Math.abs((measurePitch(voice(hz), 48_000) ?? 0) / hz - 1)).toBeLessThan(0.03);
    }
  });

  it("finds no note in noise", () => {
    let seed = 1;
    const noise = Float32Array.from({ length: 2048 }, () => (seed = (seed * 16_807) % 2_147_483_647) / 2 ** 30 - 1);
    expect(measurePitch(noise, 48_000)).toBeNull();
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
    expect(laugh).toEqual({ durationMs: 3000, loudDb: -25, peakDb: -19, pitchHz: 300 });
  });

  it("hears a louder laugh as exactly that much louder", () => {
    // Each "ha" starts loud and fades into the room.
    const haHa = (db: number) => Array.from({ length: 100 }, (_, i) => frames(1, Math.max(-55, db - (i % 8) * 5))[0]);
    const loudDb = (db: number) => measureLaugh(haHa(db), 5000, -55).loudDb;
    for (const db of [-38, -30, -20]) {
      for (const louder of [3, 6, 10]) expect(loudDb(db + louder) - loudDb(db)).toBeCloseTo(louder, 0);
    }
  });

  it("doesn't mistake a noisy room for a laugh", () => {
    expect(measureLaugh(frames(100, -40), 5000, -41).durationMs).toBe(0);
  });

  it("still hears a laugh that started during the countdown", () => {
    expect(measureLaugh(frames(100, -20), 5000, -20).durationMs).toBe(5000);
  });

  it("hears nothing in silence", () => {
    const nothing = { durationMs: 0, loudDb: -100, peakDb: -100, pitchHz: null };
    const silence: Frame[] = frames(100, -100, null).map((frame) => ({ ...frame, peakDb: -100 }));
    expect(measureLaugh(silence, 5000, -100)).toEqual(nothing);
  });

  it("remembers how loud a steady sound was, so it isn't mistaken for silence", () => {
    const { durationMs, peakDb } = measureLaugh(frames(100, -31), 5000, -31);
    expect(durationMs).toBe(0);
    expect(peakDb).toBeGreaterThan(-45);
  });

  it("names a note only if there were enough of them", () => {
    const wheeze = frames(96, -25, null);
    expect(measureLaugh([...wheeze, ...frames(4, -25)], 5000, -70).pitchHz).toBeNull();
    expect(measureLaugh([...wheeze, ...frames(5, -25)], 5000, -70).pitchHz).toBe(300);
  });
});
