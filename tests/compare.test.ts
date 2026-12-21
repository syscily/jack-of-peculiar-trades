import { describe, expect, it } from "vitest";
import { compareToBaseline } from "@/lib/compare";
import { rankFor } from "@/lib/rank";
import type { Features } from "@/lib/types";

const baseline: Features = {
  durationSec: 2,
  avgDb: -30,
  peakDb: -10,
  medianPitchHz: 200,
  pitchWobble: 0.5,
  bursts: 1,
  onsetSharpnessDb: 20,
};

describe("compareToBaseline", () => {
  it("treats the first attempt as the baseline", () => {
    expect(compareToBaseline(baseline, null, null)).toEqual({ kind: "first-attempt" });
  });

  it("treats a baseline with no assigned note as a first attempt", () => {
    expect(compareToBaseline(baseline, baseline, null)).toEqual({ kind: "first-attempt" });
  });

  it("counts higher pitch as an improvement on 'higher'", () => {
    const result = compareToBaseline({ ...baseline, medianPitchHz: 240 }, baseline, "higher");
    expect(result).toMatchObject({ kind: "compared", change: 40, unit: "Hz", improved: true });
  });

  it("does not count higher pitch as an improvement on 'lower'", () => {
    const result = compareToBaseline({ ...baseline, medianPitchHz: 240 }, baseline, "lower");
    expect(result).toMatchObject({ improved: false, change: 40 });
  });

  it("counts a quieter take as 'softer'", () => {
    const result = compareToBaseline({ ...baseline, avgDb: -36 }, baseline, "softer");
    expect(result).toMatchObject({ improved: true, change: -6, unit: "dB" });
  });

  it("ignores changes too small to hear", () => {
    const result = compareToBaseline({ ...baseline, durationSec: 2.1 }, baseline, "longer");
    expect(result).toMatchObject({ improved: false, change: 0.1 });
  });

  it("counts less wobble as 'steadier'", () => {
    const result = compareToBaseline({ ...baseline, pitchWobble: 0.2 }, baseline, "steadier");
    expect(result).toMatchObject({ improved: true, change: -0.3 });
  });

  it("records no change when pitch could not be heard", () => {
    const result = compareToBaseline({ ...baseline, medianPitchHz: null }, baseline, "higher");
    expect(result).toMatchObject({ improved: false, change: null, attemptValue: null });
  });
});

describe("rankFor", () => {
  it.each([
    [0, "Apprentice"],
    [1, "Journeyman"],
    [2, "Journeyman"],
    [3, "Craftsman"],
    [5, "Craftsman"],
    [6, "Master of None"],
    [40, "Master of None"],
  ])("%i improvements make a %s", (improvements, rank) => {
    expect(rankFor(improvements)).toBe(rank);
  });
});
