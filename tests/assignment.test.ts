import { describe, expect, it } from "vitest";
import {
  type Assignment,
  changeSince,
  chooseAssignment,
  directionOf,
  explain,
  gradeAttempt,
  inUnits,
  isMeasurable,
  movedToward,
  type Trait,
} from "@/lib/assignment";
import type { Laugh, Smile } from "@/lib/types";

const ordinary: Laugh = { durationMs: 1500, loudDb: -36, peakDb: -15, pitchHz: 300, laughConfidence: 0.9, heardInstead: null };
const face = (smile: number, mouth?: number): Smile => ({
  maxSmile: smile,
  smileTimeline: [0, 1, 2].map((i) => ({ atMs: i * 100, smile, ...(mouth !== undefined && { mouth }) })),
});

describe("chooseAssignment", () => {
  it("asks for the reverse of the most extreme trait", () => {
    expect(chooseAssignment({ ...ordinary, loudDb: -16 }, 20)).toEqual({ trait: "loudness", before: -16, target: -22 });
    const direction = (changes: Partial<Laugh>, mouth = 20) => directionOf(chooseAssignment({ ...ordinary, ...changes }, mouth));
    expect(direction({ loudDb: -16 })).toBe("quieter");
    expect(direction({ loudDb: -44 })).toBe("louder");
    expect(direction({ durationMs: 5000 })).toBe("shorter");
    expect(direction({ durationMs: 800 })).toBe("longer");
    expect(direction({}, 4)).toBe("wider");
    expect(direction({}, 50)).toBe("more closed");
  });

  it("asks for a mouth 20 points wider or more closed, and never so wide that it could pass for a smile", () => {
    expect(chooseAssignment(ordinary, 4)).toEqual({ trait: "mouth", before: 4, target: 24 });
    expect(chooseAssignment(ordinary, 50)).toEqual({ trait: "mouth", before: 50, target: 30 });
    for (let mouth = 0; mouth <= 100; mouth++) {
      const { trait, target } = chooseAssignment(ordinary, mouth);
      if (trait === "mouth") expect(target >= 5 && (target <= 45 || target < mouth)).toBe(true);
    }
  });

  it("copes with a session that never read the mouth", () => {
    for (const durationMs of [300, 1500, 5000]) expect(chooseAssignment({ ...ordinary, durationMs }, null).trait).not.toBe("mouth");
  });

  it("always finds something to ask for, and never a loudness the microphone can't tell", () => {
    for (let loudDb = -50; loudDb <= 0; loudDb++) {
      for (const durationMs of [200, 1500, 5000]) {
        const { trait, before, target } = chooseAssignment({ ...ordinary, loudDb, durationMs }, null);
        expect(target).not.toBe(before);
        if (trait === "loudness") expect(target >= -45 && target <= -10).toBe(true);
      }
    }
  });
});

describe("gradeAttempt", () => {
  const louder = { trait: "loudness", before: -36, target: -26 } as const;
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
    const wider = { trait: "mouth", before: 4, target: 24 } as const;
    expect(report(wider, {}, face(0.1, 0.24))).toEqual(hit);
    expect(report({ ...wider, before: 50, target: 30 }, {}, face(0.1, 0.1))).toEqual(hit);
  });

  it("is a miss by distance, in the trait's own units", () => {
    expect(report(louder, { loudDb: -30 })).toEqual(["MISS", "Missed by 4 dB."]);
    expect(report(louder, { loudDb: -40 })).toEqual(["MISS", "Missed by 14 dB."]);
    expect(report({ ...louder, trait: "length", before: 1200, target: 2400 }, { durationMs: 1800 })[1]).toBe("Missed by 0.6 s.");
    expect(report({ ...louder, trait: "mouth", before: 4, target: 24 }, {}, face(0.1, 0.12))[1]).toBe("Missed by 12 points.");
    expect(report({ ...louder, trait: "mouth", before: 4, target: 24 }, {}, face(0.1, 0.23))[1]).toBe("Missed by 1 point.");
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
    const from = (trait: Trait, before: number) => ({ trait, before, target: 0 }) as const;
    expect(changeSince(from("loudness", -36), -30)).toBe("6 dB louder");
    expect(changeSince(from("length", 1200), 800)).toBe("0.4 s shorter");
    expect(changeSince(from("mouth", 4), 30)).toBe("26 points wider");
    expect(changeSince(from("mouth", 50), 30)).toBe("20 points more closed");
    expect(changeSince(from("loudness", -36), -36.2)).toBe("no change");
  });
});

describe("inUnits", () => {
  it("speaks plainly", () => {
    expect([inUnits("length", 2440), inUnits("loudness", -31.6), inUnits("mouth", 24)]).toEqual(["2.4 s", "−32 dB", "24%"]);
  });
});

describe("movedToward", () => {
  it.each<[Assignment, number, number, number]>([
    // the assignment, then a Trial 2 that moved half a step, one that moved less, and one that went the wrong way
    [{ trait: "loudness", before: -40, target: -34 }, -37, -37.5, -45],
    [{ trait: "loudness", before: -16, target: -22 }, -19, -18.5, -10],
    [{ trait: "length", before: 1000, target: 2000 }, 1415, 1400, 500],
    [{ trait: "length", before: 4000, target: 2000 }, 2828, 2900, 5000],
    [{ trait: "mouth", before: 4, target: 24 }, 14, 13, 0],
    [{ trait: "mouth", before: 50, target: 30 }, 40, 41, 70],
  ])("%o", (assignment, enough, tooLittle, wrongWay) => {
    expect([enough, tooLittle, wrongWay, assignment.before, assignment.target].map((after) => movedToward(assignment, after))).toEqual([
      true, false, false, false, true,
    ]);
  });
});

it("knows a protocol it can't grade any more", () => {
  expect(["loudness", "length", "mouth", "pitch", "toString"].map((trait) => isMeasurable({ trait }))).toEqual([true, true, true, false, false]);
});
