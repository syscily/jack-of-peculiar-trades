import { describe, expect, it } from "vitest";
import { judgeSound } from "@/lib/laughter";

const heard = (sounds: Record<string, number>) =>
  Object.entries(sounds).map(([categoryName, score]) => ({ categoryName, score }));

describe("judgeSound", () => {
  it("adds up every kind of laughter, and takes the most laugh-like second", () => {
    const seconds = [heard({ Speech: 0.4 }), heard({ Laughter: 0.3, Giggle: 0.2, "Chuckle, chortle": 0.1 })];
    expect(judgeSound(seconds)).toEqual({ laughConfidence: 0.6, heardInstead: "Speech" });
  });

  it("never goes above 1", () => {
    expect(judgeSound([heard({ Laughter: 0.9, "Belly laugh": 0.8 })]).laughConfidence).toBe(1);
  });

  it("names the strongest other sound over the whole take, but never the room", () => {
    const seconds = [heard({ Music: 0.5, Silence: 0.9, "Inside, small room": 0.8 }), heard({ Music: 0.5, Speech: 0.7 })];
    expect(judgeSound(seconds)).toEqual({ laughConfidence: 0, heardInstead: "Music" });
  });

  it("is unverified if nothing was classified", () => {
    expect(judgeSound([])).toEqual({ laughConfidence: null, heardInstead: null });
  });
});
