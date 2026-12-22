import { describe, expect, it } from "vitest";
import { biggestSmile, faceTime, smileTime } from "@/lib/smile";
import { writeVerdict } from "@/lib/verdict";

const timeline = (...smiles: number[]) => smiles.map((smile, i) => ({ atMs: i * 100, smile }));

describe("biggestSmile", () => {
  it("finds the biggest smile and when it happened", () => {
    expect(biggestSmile(timeline(0, 0.1, 0.6, 0.8, 0.7, 0.1))).toEqual({ atMs: 300, smile: 0.7 });
  });

  it("ignores a single odd frame", () => {
    expect(biggestSmile(timeline(0.1, 0.1, 0.9, 0.1, 0.1)).smile).toBe(0.1);
  });

  it("finds no smile in an empty timeline", () => {
    expect(biggestSmile([])).toEqual({ atMs: 0, smile: 0 });
  });
});

describe("faceTime", () => {
  it("adds up the time in view, leaving out the gaps", () => {
    expect(faceTime([])).toBe(0);
    const inAndOut = [0, 100, 200, 3000, 3100].map((atMs) => ({ atMs, smile: 0 }));
    expect(faceTime(inAndOut)).toBe(300);
  });
});

describe("smileTime", () => {
  it("counts only the time spent smiling", () => {
    expect(smileTime(timeline(0.1, 0.1, 0.6, 0.7, 0.6, 0.1, 0.1))).toBe(300);
    expect(smileTime(timeline(0.1, 0.1, 0.9, 0.1, 0.1))).toBe(0);
    expect(smileTime([])).toBe(0);
  });
});

describe("writeVerdict", () => {
  it("depends on what happened", () => {
    const deadpan = { laughCertainty: 0.9, maxSmile: 0.1 };
    expect(writeVerdict(deadpan)).toMatch("unmoved face");
    expect(writeVerdict({ ...deadpan, maxSmile: 0.7 })).toMatch("A smile was observed.");
    expect(writeVerdict({ ...deadpan, laughCertainty: 0.2 })).toMatch("rumor");
  });
});
