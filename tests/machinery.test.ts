import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Dismissal } from "@/components/Dismissal";
import { LabRecords } from "@/components/LabRecords";
import { SampleIntake } from "@/components/SampleIntake";
import { nextArrival } from "@/components/use-arrived";
import { INSTRUMENTS, litLamps } from "@/lib/boot";
import type { Face } from "@/lib/face";
import { liveSigns, placeFace, TRACE_POINTS } from "@/lib/live-signs";

const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const frame = (rmsDb: number) => ({ rmsDb, peakDb: rmsDb, pitchHz: null });
const smiles = (...levels: number[]) => levels.map((smile, i) => ({ atMs: i * 100, smile }));

describe("the lamps", () => {
  it("light in order, whichever instrument is ready first", () => {
    expect(litLamps(["power", "ear model", "face model"])).toEqual(["power"]);
    expect(litLamps(["power", "ear model", "face model", "camera"])).toEqual(["power", "camera", "face model", "ear model"]);
  });

  it("don't wait for the ear model, or claim it's ready", () => {
    const withoutEars = INSTRUMENTS.filter((name) => name !== "ear model");
    expect(litLamps(withoutEars)).toEqual(withoutEars);
  });
});

describe("the camera panel", () => {
  it("raises the alarm for a smile, but not for one odd frame", () => {
    const isSmiling = (...levels: number[]) => liveSigns({ frames: [], smileTimeline: smiles(...levels) }, -60).isSmiling;
    expect(isSmiling()).toBe(false);
    expect(isSmiling(0, 0, 0.9)).toBe(false);
    expect(isSmiling(0, 0.9, 0)).toBe(false);
    expect(isSmiling(0, 0.4, 0.4)).toBe(true);
    expect(isSmiling(0, 0.39, 0.39)).toBe(false);
  });

  it("hears laughter above the same line the measurements use, and stays with it between one ha and the next", () => {
    const isLaughing = (...levels: number[]) => liveSigns({ frames: levels.map(frame), smileTimeline: [] }, -60).isLaughing;
    expect(isLaughing(-51)).toBe(false);
    expect(isLaughing(-50)).toBe(true);
    expect(isLaughing(-20, ...Array(9).fill(-90))).toBe(true);
    expect(isLaughing(-20, ...Array(10).fill(-90))).toBe(false);
  });

  it("shows how open the mouth has been for the last half second", () => {
    const mouths = [0.9, 0.2, 0.2, 0.2, 0.2, 0.3].map((mouth, i) => ({ atMs: i * 100, smile: 0, mouth }));
    expect(liveSigns({ frames: [], smileTimeline: mouths }, -60).mouth).toBe(22);
    expect(liveSigns({ frames: [], smileTimeline: smiles(0, 0) }, -60).mouth).toBeNull();
  });

  it("traces only the latest readings", () => {
    const { trace } = liveSigns({ frames: Array(100).fill(frame(-35)), smileTimeline: [] }, -60);
    expect(trace).toHaveLength(TRACE_POINTS);
    expect(trace[0]).toBe(0.5);
  });

  it("puts landmarks where the mirrored, cropped video shows them", () => {
    const at = (x: number, y: number) => placeFace({ nose: { x, y } } as Face, { width: 640, height: 480 }, { width: 640, height: 400 }).nose;
    expect(at(0.5, 0.5)).toEqual({ x: 320, y: 200 });
    expect(at(0.25, 0.5)).toEqual({ x: 480, y: 200 }); // mirrored
    expect(at(0.5, 0)).toEqual({ x: 320, y: -40 }); // cropped off the top
  });
});

describe("the dark display", () => {
  const intake = (props: Parameters<typeof SampleIntake>[0]) => text(renderToStaticMarkup(createElement(SampleIntake, props)));
  const timeline = (received: number, writes: number) => ({ readings: [], received, writes, savedRuns: [] });

  it("seals a batch only once one is stored, and gives its real size", () => {
    expect(intake({ received: 3 })).toContain("SAMPLES RECEIVED 3 STATUS COLLECTING");
    expect(intake({ received: 4, timeline: timeline(3, 1) })).toContain("BATCH SEALED Readout recorded: one batch of 3 samples.");
    expect(intake({ received: 7, timeline: timeline(7, 2) })).toContain("Readout recorded: 2 batches, 7 samples in all.");
  });

  it("never makes up a count for the records", () => {
    const records = (props: Partial<Parameters<typeof LabRecords>[0]>) =>
      renderToStaticMarkup(createElement(LabRecords, { keptStraightFace: true, ...props }));
    expect(records({})).toContain("Review in progress…");
    const updated = records({ now: { laughs: 1284, straightFaces: 312 } });
    expect(updated).toContain('aria-label="1,284"');
    expect(updated).toContain("Updated with your session.");
    expect(updated).not.toContain("tick\"");
  });
});

describe("a rejection", () => {
  const notice = (isRejected: boolean) =>
    text(renderToStaticMarkup(createElement(Dismissal, { reason: "Sample rejected: contaminated with music.", isRejected, isNew: true })));

  it("says it won't be retried only if it failed fast", () => {
    expect(notice(true)).toContain("contaminated with music · Not retried");
    expect(notice(false)).not.toContain("Not retried");
  });
});

describe("something arriving", () => {
  const follow = (...isHere: boolean[]) => isHere.reduce<ReturnType<typeof nextArrival> | null>(nextArrival, null);

  it("is news only if the page saw it wasn't there, and only once", () => {
    expect(follow(true)).toBe("old"); // there when the page loaded
    expect(follow(false, true)).toBe("arrived");
    expect(follow(false, true, true)).toBe("arrived");
    expect(follow(false, true, false, true)).toBe("old"); // a refused rush brings the results back
  });
});
