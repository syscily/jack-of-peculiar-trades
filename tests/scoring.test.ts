import { describe, expect, it } from "vitest";
import { deadpanScore, inspectEvidence, laughStrength } from "@/lib/scoring";
import type { Laugh, Smile } from "@/lib/types";
import { readEvidence } from "@/lib/validate";

const hearty: Laugh = { durationMs: 4000, avgDb: -15, peakDb: -3, pitchHz: 300, laughConfidence: 0.9, heardInstead: "Speech" };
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
    expect(reasonFor({ ...hearty, durationMs: 0, avgDb: -100, peakDb: -100 })).toBe("Silence is not a laugh.");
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

describe("laughStrength", () => {
  it("lets a quiet real laugh score well", () => {
    expect(laughStrength({ ...hearty, avgDb: -48 })).toBe(1);
  });

  it("gives a shy but recognized laugh more than one that sounded like speech", () => {
    expect(laughStrength({ ...hearty, laughConfidence: 0.04 })).toBe(0.77);
    expect(laughStrength({ ...hearty, laughConfidence: 0 })).toBe(0.5);
  });

  it("gives loudness no credit unless the classifier couldn't run", () => {
    expect(laughStrength({ ...hearty, laughConfidence: 0 })).toBe(0.5);
    expect(laughStrength({ ...hearty, laughConfidence: null })).toBe(1);
    expect(laughStrength({ ...hearty, laughConfidence: null, avgDb: -35, durationMs: 1500 })).toBe(0.5);
  });
});

describe("deadpanScore", () => {
  it("rewards laughing and punishes smiling", () => {
    expect(deadpanScore(0.8, 0)).toBe(0.8);
    expect(deadpanScore(0.8, 0.5)).toBe(0.4);
    expect(deadpanScore(0.8, 1)).toBe(0);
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
    expect(readEvidence({ laugh: { ...hearty, avgDb: 12 }, smile })).toBeNull();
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
