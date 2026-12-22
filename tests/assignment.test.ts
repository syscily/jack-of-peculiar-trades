import { describe, expect, it } from "vitest";
import { chooseAssignment, directionOf, gradeAttempt, inUnits } from "@/lib/assignment";
import type { Laugh, Smile } from "@/lib/types";

const ordinary: Laugh = { durationMs: 2500, avgDb: -30, peakDb: -15, pitchHz: 300, laughConfidence: 0.9, heardInstead: null };
const face = (smile: number): Smile => ({ maxSmile: smile, smileTimeline: [0, 1, 2].map((i) => ({ atMs: i * 100, smile })) });

describe("chooseAssignment", () => {
  it("asks for the opposite of the most extreme trait, or for more of it", () => {
    const loud = { ...ordinary, avgDb: -12 };
    expect(chooseAssignment("opposite", loud)).toEqual({ strategy: "opposite", trait: "loudness", before: -12, target: -22 });
    expect(chooseAssignment("more", loud).target).toBe(-2);

    const short = { ...ordinary, durationMs: 800 };
    expect(directionOf(chooseAssignment("opposite", short))).toBe("longer");
    expect(directionOf(chooseAssignment("more", short))).toBe("shorter");

    const high = { ...ordinary, pitchHz: 600 };
    expect(directionOf(chooseAssignment("opposite", high))).toBe("lower");
    expect(directionOf(chooseAssignment("more", high))).toBe("higher");
  });

  it("never asks for more than a take or a voice allows", () => {
    expect(chooseAssignment("more", { ...ordinary, durationMs: 4000 }).target).toBe(5000);
    expect(chooseAssignment("more", { ...ordinary, durationMs: 5000 }).trait).not.toBe("length");
    expect(chooseAssignment("more", { ...ordinary, pitchHz: 1000 }).trait).not.toBe("pitch");
  });

  it("copes without a clear note", () => {
    expect(chooseAssignment("opposite", { ...ordinary, durationMs: 5000, pitchHz: null }).trait).toBe("loudness");
  });
});

describe("gradeAttempt", () => {
  const quieter = { strategy: "opposite", trait: "loudness", before: -12, target: -22 } as const;

  it("scores the share of the way to the target", () => {
    expect(gradeAttempt(quieter, { ...ordinary, avgDb: -17 }, face(0.1)).improvement).toBe(0.5);
    expect(gradeAttempt(quieter, { ...ordinary, avgDb: -40 }, face(0.1)).improvement).toBe(1);
  });

  it("gives nothing for the wrong direction, or for barely moving", () => {
    expect(gradeAttempt(quieter, { ...ordinary, avgDb: -6 }, face(0.1))).toMatchObject({ moved: false, improvement: 0 });
    expect(gradeAttempt(quieter, { ...ordinary, avgDb: -12.5 }, face(0.1))).toMatchObject({ moved: false, improvement: 0 });
  });

  it("gives nothing if the face gave way", () => {
    const smiled = gradeAttempt(quieter, { ...ordinary, avgDb: -22 }, face(0.8));
    expect(smiled).toMatchObject({ moved: true, straightFace: false, improvement: 0 });
  });
});

describe("inUnits", () => {
  it("speaks plainly", () => {
    expect([inUnits("length", 2440), inUnits("loudness", -31.6), inUnits("pitch", 240)]).toEqual(["2.4 s", "−32 dB", "240 Hz"]);
  });
});
