import { describe, expect, it } from "vitest";
import type { Frame } from "@/lib/audio";
import { TAKE_MS } from "@/lib/scoring";
import { biggestSmile, SMILE_THRESHOLD } from "@/lib/smile";
import { addToTimeline, firstSmileAt, latestReading } from "@/lib/timeline";
import type { Reading } from "@/lib/types";
import { readReading } from "@/lib/validate";

const reading = (elapsedMs: number, smiledAtMs?: number): Reading => ({
  elapsedMs,
  laugh: 0.5,
  smile: 0.1,
  ...(smiledAtMs !== undefined && { smiledAtMs }),
});
const times = (readings: Reading[]) => readings.map(({ elapsedMs }) => elapsedMs);

describe("addToTimeline", () => {
  it("joins two batches, whichever lands first", () => {
    const early = [1000, 2000, 3000].map((ms) => reading(ms));
    const late = [4000, 5000].map((ms) => reading(ms));
    const timeline = addToTimeline(addToTimeline(undefined, "run 1", late), "run 2", early);
    expect(times(timeline.readings)).toEqual([1000, 2000, 3000, 4000, 5000]);
    expect(timeline).toMatchObject({ received: 5, writes: 2 });
  });

  it("sorts a batch that arrives out of order", () => {
    expect(times(addToTimeline(undefined, "run 1", [reading(3000), reading(1000), reading(2000)]).readings)).toEqual([1000, 2000, 3000]);
  });

  it("ignores a second reading for the same moment", () => {
    const first = addToTimeline(undefined, "run 1", [reading(1000), reading(5000)]);
    const { readings } = addToTimeline(first, "run 2", [{ ...reading(5000), laugh: 1 }]);
    expect(readings).toEqual([reading(1000), reading(5000)]);
  });

  it("changes nothing when a run saves its batch again", () => {
    const once = addToTimeline(undefined, "run 1", [reading(1000), reading(2000)]);
    expect(addToTimeline(once, "run 1", [reading(1000), reading(2000)])).toEqual(once);
  });
});

describe("firstSmileAt", () => {
  it("finds the first moment, not the biggest smile", () => {
    expect(firstSmileAt([reading(1000), reading(3000, 2300), reading(4000, 3100)])).toBe(2300);
  });

  it("is null if the face held", () => {
    expect(firstSmileAt([reading(1000), reading(2000)])).toBeNull();
    expect(firstSmileAt([])).toBeNull();
  });
});

describe("latestReading", () => {
  const loud: Frame = { rmsDb: -20, peakDb: -10, pitchHz: 300 };
  const quiet: Frame = { rmsDb: -70, peakDb: -60, pitchHz: null };
  /** Five seconds with a smile from smileFrom to smileTo, seen only up to elapsedMs. */
  const takeAt = (elapsedMs: number, smileFrom: number, smileTo: number) => ({
    frames: Array.from({ length: elapsedMs / 50 }, (_, i) => (i < 40 ? quiet : loud)),
    smileTimeline: Array.from({ length: elapsedMs / 100 }, (_, i) => ({
      atMs: i * 100,
      smile: i * 100 >= smileFrom && i * 100 < smileTo ? 0.7 : 0.1,
    })),
  });
  const wholeTake = (from: number, to: number) =>
    [1000, 2000, 3000, 4000, 5000].map((ms) => latestReading(takeAt(ms, from, to), ms, TAKE_MS));

  it("covers its own second, not the whole laugh so far", () => {
    const readings = wholeTake(2300, 2600);
    expect(readings.map((r) => r.laugh)).toEqual([0, 0, 0.8, 0.8, 0.8]);
    expect(readings.map((r) => r.smile)).toEqual([0.1, 0.1, 0.7, 0.1, 0.1]);
    expect(firstSmileAt(readings)).toBe(2300);
  });

  it.each([0, 900, 1900, 2000, 2900, 3000, 4800, 4900])("agrees with the certificate about a flicker at %i ms", (at) => {
    for (const length of [100, 200, 300]) {
      const { smile } = biggestSmile(takeAt(5000, at, at + length).smileTimeline);
      expect(firstSmileAt(wholeTake(at, at + length)) !== null).toBe(smile >= SMILE_THRESHOLD);
    }
  });

  it("averages how open the mouth was in its own second, and leaves it out if nobody read it", () => {
    const smileTimeline = Array.from({ length: 30 }, (_, i) => ({ atMs: i * 100, smile: 0, mouth: i < 18 ? 0.9 : 0.2 }));
    expect(latestReading({ frames: [loud], smileTimeline }, 3000, TAKE_MS).mouth).toBe(0.2);
    expect(latestReading(takeAt(3000, 0, 0), 3000, TAKE_MS)).not.toHaveProperty("mouth");
  });

  it("doesn't call an unseen face a straight one", () => {
    expect(latestReading({ frames: [loud], smileTimeline: [] }, 1000, TAKE_MS).smile).toBeUndefined();
  });
});

it("readReading drops anything a take couldn't have", () => {
  expect(readReading({ ...reading(1000, 900), extra: "x" })).toEqual(reading(1000, 900));
  expect(readReading({ ...reading(1000), mouth: 0.4 })).toEqual({ ...reading(1000), mouth: 0.4 });
  expect(readReading({ ...reading(1000), mouth: 9 })).toEqual(reading(1000));
  for (const bad of [null, {}, { elapsedMs: 1000 }, { elapsedMs: -1, laugh: 0 }, { elapsedMs: 1000, laugh: 9 }]) {
    expect(readReading(bad)).toBeNull();
  }
});
