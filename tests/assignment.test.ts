import { describe, expect, it } from "vitest";
import {
  type Assignment,
  changeSince,
  chooseAssignment,
  directionOf,
  explain,
  gradeAttempt,
  inUnits,
  type Trait,
} from "@/lib/assignment";
import type { Laugh, Smile } from "@/lib/types";

const ordinary: Laugh = { durationMs: 1500, loudDb: -30, peakDb: -15, pitchHz: 300, laughConfidence: 0.9, heardInstead: null };
const face = (smile: number): Smile => ({ maxSmile: smile, smileTimeline: [0, 1, 2].map((i) => ({ atMs: i * 100, smile })) });

describe("chooseAssignment", () => {
  it("asks for the opposite of the most extreme trait, or for more of it", () => {
    const loud = { ...ordinary, loudDb: -16 };
    expect(chooseAssignment("opposite", loud)).toEqual({ strategy: "opposite", trait: "loudness", before: -16, target: -22 });
    expect(chooseAssignment("more", loud).target).toBe(-10);

    const short = { ...ordinary, durationMs: 800 };
    expect(directionOf(chooseAssignment("opposite", short))).toBe("longer");
    expect(directionOf(chooseAssignment("more", short))).toBe("shorter");

    const high = { ...ordinary, pitchHz: 500 };
    expect(directionOf(chooseAssignment("opposite", high))).toBe("lower");
    expect(directionOf(chooseAssignment("more", high))).toBe("higher");
  });

  it("only picks a trait with a whole step of room both ways", () => {
    const long = (durationMs: number) => chooseAssignment("more", { ...ordinary, durationMs });
    expect(long(2500)).toMatchObject({ trait: "length", target: 5000 });
    expect(long(2600).trait).not.toBe("length");
    expect(chooseAssignment("opposite", { ...ordinary, durationMs: 500 }).trait).not.toBe("length");
    expect(chooseAssignment("more", { ...ordinary, pitchHz: 700 }).trait).not.toBe("pitch");
  });

  it("copes without a clear note", () => {
    expect(chooseAssignment("opposite", { ...ordinary, durationMs: 5000, pitchHz: null }).trait).toBe("loudness");
  });

  it("never asks for a loudness the microphone can't tell", () => {
    for (let loudDb = -50; loudDb <= 0; loudDb++) {
      for (const strategy of ["opposite", "more"] as const) {
        // With no other trait to pick, it has to be loudness.
        const { trait, target } = chooseAssignment(strategy, { ...ordinary, loudDb, durationMs: 5000, pitchHz: null });
        expect(trait).toBe("loudness");
        expect(Math.abs(target - loudDb)).toBe(6);
        if (loudDb < -39) expect(target).toBeGreaterThan(loudDb);
        else if (loudDb > -16) expect(target).toBeLessThan(loudDb);
        else expect(target >= -45 && target <= -10).toBe(true);
      }
    }
  });
});

describe("gradeAttempt", () => {
  const louder = { strategy: "opposite", trait: "loudness", before: -36, target: -26 } as const;
  const report = (assignment: Assignment, laugh: Partial<Laugh>, smile = face(0.1)) => {
    const attempt = gradeAttempt(assignment, { ...ordinary, ...laugh }, smile);
    return [attempt.hit ? "HIT" : "MISS", explain(assignment, attempt)];
  };

  it("is a hit at the target or beyond, with a straight face", () => {
    const hit = ["HIT", "You reached the target with a straight face."];
    expect(report(louder, { loudDb: -26 })).toEqual(hit);
    expect(report(louder, { loudDb: -20 })).toEqual(hit);
    expect(report({ ...louder, before: -16 }, { loudDb: -30 })).toEqual(hit);
    expect(report({ ...louder, trait: "length", before: 1200, target: 600 }, { durationMs: 550 })).toEqual(hit);
    expect(report({ ...louder, trait: "pitch", before: 300, target: 450 }, { pitchHz: 460 })).toEqual(hit);
  });

  it("is a miss by distance, in the trait's own units", () => {
    expect(report(louder, { loudDb: -30 })).toEqual(["MISS", "Missed by 4 dB."]);
    expect(report(louder, { loudDb: -40 })).toEqual(["MISS", "Missed by 14 dB."]);
    expect(report({ ...louder, trait: "length", before: 1200, target: 2400 }, { durationMs: 1800 })[1]).toBe("Missed by 0.6 s.");
    expect(report({ ...louder, trait: "pitch", before: 300, target: 450 }, { pitchHz: 401 })[1]).toBe("Missed by 2 semitones.");
    expect(report({ ...louder, trait: "pitch", before: 300, target: 450 }, { pitchHz: 445 })[1]).toBe("Missed by less than a semitone.");
  });

  it("never misses a target it appears to have reached", () => {
    expect(report(louder, { loudDb: -26.4 })[0]).toBe("HIT");
    expect(report(louder, { loudDb: -26.6 })).toEqual(["MISS", "Missed by 1 dB."]);
  });

  it("is a miss by smile, even at the target", () => {
    const grin = { maxSmile: 0.8, smileTimeline: [0.1, 0.8, 0.8, 0.1].map((smile, i) => ({ atMs: 2200 + i * 100, smile })) };
    expect(report(louder, { loudDb: -26 }, grin)).toEqual(["MISS", "Target reached, but you smiled at 2.3 s."]);
    expect(report(louder, { loudDb: -30 }, grin)).toEqual(["MISS", "You smiled at 2.3 s, and missed by 4 dB."]);
  });
});

describe("changeSince", () => {
  it("says what changed since take 1", () => {
    const from = (trait: Trait, before: number) => ({ strategy: "more", trait, before, target: 0 }) as const;
    expect(changeSince(from("loudness", -36), -30)).toBe("6 dB louder");
    expect(changeSince(from("length", 1200), 800)).toBe("0.4 s shorter");
    expect(changeSince(from("pitch", 300), 400)).toBe("5 semitones higher");
    expect(changeSince(from("loudness", -36), -36.2)).toBe("no change");
  });
});

describe("inUnits", () => {
  it("speaks plainly", () => {
    expect([inUnits("length", 2440), inUnits("loudness", -31.6), inUnits("pitch", 240)]).toEqual(["2.4 s", "−32 dB", "240 Hz"]);
  });
});
