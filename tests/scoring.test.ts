import { describe, expect, it } from "vitest";
import { deadpanScore, inspectEvidence, laughCertainty } from "@/lib/scoring";
import type { Laugh, Smile } from "@/lib/types";
import { readEvidence } from "@/lib/validate";

const hearty: Laugh = { durationMs: 4000, loudDb: -15, peakDb: -3, pitchHz: 300, laughConfidence: 0.9, heardInstead: "Speech" };
const readings = Array.from({ length: 50 }, (_, i) => ({ atMs: i * 100, smile: 0.1 }));
const seen: Smile = { maxSmile: 0.1, smileTimeline: readings };
const reasonFor = (laugh: unknown, smile: unknown = seen) => inspectEvidence({ laugh, smile }).reason;

describe("inspectEvidence", () => {
  it("accepts a laugh with a face", () => {
    expect(inspectEvidence({ laugh: hearty, smile: seen })).toEqual({ evidence: { laugh: hearty, smile: seen }, reason: null });
  });

  it("rejects sounds that aren't laughter, and names them", () => {
    const music = { ...hearty, laughConfidence: 0.01, heardInstead: "Music" };
    expect(reasonFor(music)).toBe("That sounded like music. The guild only grades laughter.");
    expect(reasonFor({ ...music, heardInstead: null })).toBe("That didn't sound like a laugh. The guild only grades laughter.");
    expect(reasonFor({ ...music, durationMs: 0 })).toMatch("music");
    expect(reasonFor({ ...music, laughConfidence: 0.02 })).toBeNull();
  });

  it("gives anything that sounded like speech the benefit of the doubt", () => {
    expect(reasonFor({ ...hearty, laughConfidence: 0, heardInstead: "Speech" })).toBeNull();
  });

  it("goes by loudness if the classifier couldn't run", () => {
    expect(reasonFor({ ...hearty, laughConfidence: null, heardInstead: null })).toBeNull();
  });

  it("rejects silence, and takes too short to be a laugh", () => {
    expect(reasonFor({ ...hearty, durationMs: 0, loudDb: -100, peakDb: -100 })).toBe("Silence is not a laugh.");
    expect(reasonFor({ ...hearty, durationMs: 150 })).toBe("Silence is not a laugh.");
  });

  it("rejects a take with no face for most of it", () => {
    const facing = (from: number, to: number) => ({
      ...seen,
      smileTimeline: readings.filter(({ atMs }) => atMs >= from && atMs <= to),
    });
    expect(reasonFor(hearty, { maxSmile: 0, smileTimeline: [] })).toMatch("We need to see you not smiling.");
    expect(reasonFor(hearty, facing(0, 2000))).toMatch("We need to see you not smiling.");
    expect(reasonFor(hearty, facing(0, 3000))).toBeNull();
  });

  it("rejects missing and broken data", () => {
    expect(inspectEvidence(null).reason).toMatch("went missing");
    expect(reasonFor(null)).toMatch("went missing");
    expect(reasonFor(hearty, null)).toMatch("went missing");
    const { laughConfidence: _, ...unclassified } = hearty;
    expect(reasonFor(unclassified)).toMatch("went missing");
  });
});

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
});
