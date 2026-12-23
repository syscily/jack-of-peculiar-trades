import { describe, expect, it } from "vitest";
import { biggestSmile, faceTime } from "@/lib/smile";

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
