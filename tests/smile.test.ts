import { describe, expect, it } from "vitest";
import { biggestSmile, longestAbsence } from "@/lib/smile";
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

describe("longestAbsence", () => {
  it("counts gaps at the start, middle and end", () => {
    expect(longestAbsence([], 5000)).toBe(5000);
    expect(longestAbsence([{ atMs: 2000, smile: 0 }], 5000)).toBe(3000);
  });
});

describe("writeVerdict", () => {
  it("depends on what happened", () => {
    const deadpan = { laughStrength: 0.9, maxSmile: 0.1 };
    expect(writeVerdict(deadpan)).toMatch("unmoved face");
    expect(writeVerdict({ ...deadpan, maxSmile: 0.7 })).toMatch("A smile was observed.");
    expect(writeVerdict({ ...deadpan, laughStrength: 0.2 })).toMatch("rumor");
  });
});
