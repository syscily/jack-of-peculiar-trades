import { describe, expect, it } from "vitest";
import { extractFeatures } from "@/lib/audio";
import { reasonNotToAssess } from "@/lib/inspect";
import type { Features } from "@/lib/types";

const heard: Features = {
  durationSec: 1.5,
  avgDb: -30,
  peakDb: -12,
  medianPitchHz: 220,
  pitchWobble: 0.2,
  bursts: 1,
  onsetSharpnessDb: 25,
};

describe("reasonNotToAssess", () => {
  it("accepts an attempt the guild could hear", () => {
    expect(reasonNotToAssess(heard)).toBeNull();
  });

  it("rejects a recording with no sound bursts", () => {
    expect(reasonNotToAssess({ ...heard, bursts: 0 })).toMatch(/silence/);
  });

  it("rejects a recording that never gets louder than a whisper", () => {
    expect(reasonNotToAssess({ ...heard, peakDb: -60 })).toMatch(/silence/);
  });

  it("rejects a truly silent recording, end to end", () => {
    expect(reasonNotToAssess(extractFeatures(new Float32Array(32000), 16000))).toMatch(/silence/);
  });
});
