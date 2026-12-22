import { describe, expect, it } from "vitest";
import { deadpanScore, laughStrength, reasonToDismiss } from "@/lib/scoring";
import { isLaugh } from "@/lib/validate";

const hearty = { durationMs: 4000, avgDb: -15, peakDb: -3 };
const silence = { durationMs: 0, avgDb: -100, peakDb: -100 };

describe("reasonToDismiss", () => {
  it("dismisses silence and accepts a laugh", () => {
    expect(reasonToDismiss(silence)).toBe("Silence is not a laugh.");
    expect(reasonToDismiss(hearty)).toBeNull();
  });
});

describe("laughStrength", () => {
  it("runs from 0 to 1", () => {
    expect(laughStrength(silence)).toBe(0);
    expect(laughStrength(hearty)).toBe(1);
  });

  it("weighs loudness and staying power equally", () => {
    expect(laughStrength({ durationMs: 1500, avgDb: -35, peakDb: -20 })).toBe(0.5);
  });
});

describe("deadpanScore", () => {
  it("rewards laughing and punishes smiling", () => {
    expect(deadpanScore(0.8, 0)).toBe(0.8);
    expect(deadpanScore(0.8, 0.5)).toBe(0.4);
    expect(deadpanScore(0.8, 1)).toBe(0);
  });
});

describe("isLaugh", () => {
  it("accepts possible measurements and rejects the rest", () => {
    expect(isLaugh(hearty)).toBe(true);
    expect(isLaugh({ ...hearty, avgDb: 12 })).toBe(false);
    expect(isLaugh({ ...hearty, durationMs: "long" })).toBe(false);
    expect(isLaugh(null)).toBe(false);
  });
});
