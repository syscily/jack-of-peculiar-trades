import { describe, expect, it } from "vitest";
import { deadpanScore, laughCertainty } from "@/lib/scoring";
import type { Laugh } from "@/lib/types";
import { faultIn, readEvidence } from "@/lib/validate";

const hearty: Laugh = { durationMs: 4000, loudDb: -15, peakDb: -3, pitchHz: 300, laughConfidence: 0.9, heardInstead: "Speech" };

describe("laughCertainty", () => {
  it("gives any recognized laugh at least half, however quiet", () => {
    expect(laughCertainty({ ...hearty, laughConfidence: 0.04, loudDb: -48 })).toBe(0.54);
    expect(laughCertainty(hearty)).toBe(1);
  });

  it("gives nothing for speech", () => {
    expect(laughCertainty({ ...hearty, laughConfidence: 0 })).toBe(0);
  });

  it("goes by loudness if the classifier couldn't run", () => {
    expect(laughCertainty({ ...hearty, laughConfidence: null, loudDb: -35 })).toBe(0.5);
  });
});

describe("deadpanScore", () => {
  it("is 70 points for a straight face and 30 for laughing", () => {
    expect(deadpanScore(1, 0)).toBe(1);
    expect(deadpanScore(1, 1)).toBe(0.3);
    expect(deadpanScore(0.54, 0)).toBe(0.86);
    expect(deadpanScore(1, 0.33)).toBe(0.77);
  });

  it("stops at 50 for speech", () => {
    expect(deadpanScore(0, 0)).toBe(0.5);
    expect(deadpanScore(0, 0.8)).toBe(0.14);
  });
});

describe("readEvidence", () => {
  const smile = { maxSmile: 0.5, smileTimeline: [{ atMs: 100, smile: 0.5 }] };

  it("accepts possible measurements, and leaves anything extra behind", () => {
    expect(readEvidence({ laugh: hearty, smile })).toEqual({ laugh: hearty, smile });
    expect(readEvidence({ laugh: { ...hearty, name: "Jack" }, smile })?.laugh).toEqual(hearty);
    expect(readEvidence({ laugh: { ...hearty, pitchHz: null }, smile })).not.toBeNull();
  });

  it("rejects impossible laughs", () => {
    expect(readEvidence({ laugh: { ...hearty, loudDb: 12 }, smile })).toBeNull();
    expect(readEvidence({ laugh: { ...hearty, durationMs: "long" }, smile })).toBeNull();
    expect(readEvidence({ laugh: { ...hearty, pitchHz: 0 }, smile })).toBeNull();
    expect(readEvidence({ laugh: null, smile })).toBeNull();
    expect(readEvidence(null)).toBeNull();
  });

  it("rejects impossible classifier results", () => {
    expect(readEvidence({ laugh: { ...hearty, laughConfidence: 7 }, smile })).toBeNull();
    expect(readEvidence({ laugh: { ...hearty, heardInstead: "la".repeat(50) }, smile })).toBeNull();
  });

  it("rejects impossible smiles", () => {
    expect(readEvidence({ laugh: hearty, smile: { ...smile, smileTimeline: [{ atMs: 100, smile: 3 }] } })).toBeNull();
    expect(readEvidence({ laugh: hearty, smile: { ...smile, smileTimeline: [null] } })).toBeNull();
    expect(readEvidence({ laugh: hearty, smile: null })).toBeNull();
  });

  it("names what was wrong", () => {
    expect(String(faultIn({ laugh: { ...hearty, loudDb: 12 }, smile }))).toMatch("laugh.loudDb");
    expect(String(faultIn({ laugh: hearty, smile: null }))).toMatch("smile is missing");
    expect(faultIn({ laugh: hearty, smile })).toBeUndefined();
  });
});
