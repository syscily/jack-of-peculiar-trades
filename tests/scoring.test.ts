import { describe, expect, it } from "vitest";
import { deadpanScore, laughStrength, reasonToDismiss } from "@/lib/scoring";
import { readEvidence } from "@/lib/validate";

const hearty = { durationMs: 4000, avgDb: -15, peakDb: -3, pitchHz: 300 };
const silence = { durationMs: 0, avgDb: -100, peakDb: -100, pitchHz: null };

describe("reasonToDismiss", () => {
  const readings = Array.from({ length: 50 }, (_, i) => ({ atMs: i * 100, smile: 0.1 }));
  const seen = { maxSmile: 0.1, smileTimeline: readings };

  it("dismisses silence and accepts a laugh with a face", () => {
    expect(reasonToDismiss(silence, seen)).toBe("Silence is not a laugh.");
    expect(reasonToDismiss(hearty, seen)).toBeNull();
  });

  it("needs to see a face, for the whole take", () => {
    const lookedAway = { ...seen, smileTimeline: readings.filter(({ atMs }) => atMs < 1000 || atMs > 3000) };
    expect(reasonToDismiss(hearty, null)).toMatch("We need to see you not smiling.");
    expect(reasonToDismiss(hearty, { maxSmile: 0, smileTimeline: [] })).toMatch("We need to see you not smiling.");
    expect(reasonToDismiss(hearty, lookedAway)).toMatch("We need to see you not smiling.");
  });
});

describe("laughStrength", () => {
  it("runs from 0 to 1", () => {
    expect(laughStrength(silence)).toBe(0);
    expect(laughStrength(hearty)).toBe(1);
  });

  it("weighs loudness and staying power equally", () => {
    expect(laughStrength({ durationMs: 1500, avgDb: -35, peakDb: -20, pitchHz: null })).toBe(0.5);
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

  it("rejects impossible smiles", () => {
    expect(readEvidence({ laugh: hearty, smile: { ...smile, smileTimeline: [{ atMs: 100, smile: 3 }] } })).toBeNull();
    expect(readEvidence({ laugh: hearty, smile: { ...smile, smileTimeline: [null] } })).toBeNull();
    expect(readEvidence({ laugh: hearty, smile: null })).toBeNull();
  });
});
