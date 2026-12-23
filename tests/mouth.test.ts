import { describe, expect, it } from "vitest";
import { mouthOpening } from "@/lib/mouth";
import { readEvidence } from "@/lib/validate";

const looks = (...mouths: (number | undefined)[]) => mouths.map((mouth, i) => ({ atMs: i * 100, smile: 0, ...(mouth !== undefined && { mouth }) }));

describe("mouthOpening", () => {
  it("is the average while a face was in view, as a whole percentage", () => {
    expect(mouthOpening(looks(0, 0.5, 0.76))).toBe(42);
    expect(mouthOpening(looks(0.2, undefined, 0.4))).toBe(30);
    expect(mouthOpening(looks(0))).toBe(0);
  });

  it("is unknown for sessions from before it was read, not zero", () => {
    expect(mouthOpening([])).toBeNull();
    expect(mouthOpening(looks(undefined, undefined))).toBeNull();
  });
});

it("evidence is still valid without it, but not with an impossible one", () => {
  const laugh = { durationMs: 1500, loudDb: -30, peakDb: -10, pitchHz: null, laughConfidence: 0.9, heardInstead: null };
  const sent = (smileTimeline: object[]) => readEvidence({ laugh, smile: { maxSmile: 0, smileTimeline } })?.smile.smileTimeline;
  expect(sent(looks(undefined))).toEqual(looks(undefined));
  expect(sent(looks(0.4))).toEqual(looks(0.4));
  expect(sent(looks(1.4))).toBeUndefined();
});
