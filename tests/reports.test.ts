import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Frame } from "@/lib/audio";
import { debounceStatus } from "@/lib/progress";
import { finalTake, measureTake, reportEverySecond, reportSoFar } from "@/lib/reports";
import { inspectEvidence } from "@/lib/scoring";
import type { Take } from "@/lib/senses";

const frame = (rmsDb: number): Frame => ({ rmsDb, peakDb: rmsDb + 6, pitchHz: 300 });
const room = [frame(-60)];
/** A take that gets louder each second, with a smile in the second one. */
const takeOf = (seconds: number): Take => ({
  frames: Array.from({ length: seconds * 20 }, (_, i) => frame(-30 + Math.floor(i / 20))),
  smileTimeline: Array.from({ length: seconds * 10 }, (_, i) => ({ atMs: i * 100, smile: i >= 10 && i < 20 ? 0.6 : 0 })),
});
const ids = { assessmentId: "a", apprenticeId: "b" };

describe("reportSoFar", () => {
  it("covers everything so far, not just the latest second", () => {
    const [second, fourth] = [2, 4].map((s) => reportSoFar(takeOf(s), room, s * 1000));
    expect(second.laugh.durationMs).toBe(2000);
    expect(fourth.laugh.durationMs).toBe(4000);
    expect(fourth.laugh.peakDb).toBeGreaterThan(second.laugh.peakDb);
    expect(fourth.smile.maxSmile).toBe(0.6);
    expect(fourth.smile.smileTimeline).toHaveLength(40);
  });

  it("isn't final, and doesn't claim to know what the sound was", () => {
    const report = reportSoFar(takeOf(1), room, 1000);
    expect(report).toMatchObject({ elapsedMs: 1000, isFinal: false });
    expect(report.laugh).toMatchObject({ laughConfidence: null, heardInstead: null });
  });

  it("can report before there's anything to measure", () => {
    expect(reportSoFar({ frames: [], smileTimeline: [] }, room, 0).laugh.durationMs).toBe(0);
  });
});

describe("measureTake", () => {
  it("adds what the classifier heard", () => {
    const { laugh } = measureTake(takeOf(5), room, 5000, { laughConfidence: 0.8, heardInstead: "Speech" });
    expect(laugh).toMatchObject({ durationMs: 5000, laughConfidence: 0.8, heardInstead: "Speech" });
  });
});

describe("finalTake", () => {
  it("makes valid evidence from a last report that isn't final", () => {
    const payload = finalTake({ ...ids, ...reportSoFar(takeOf(4), room, 4000) });
    expect(Object.keys(payload).sort()).toEqual(["apprenticeId", "assessmentId", "laugh", "smile"]);
    expect(inspectEvidence(payload).reason).toBeNull();
  });

  it("restores what debounce drops: a laugh with no clear pitch is still a laugh", () => {
    const { pitchHz: _, laughConfidence: __, heardInstead: ___, ...laugh } = reportSoFar(takeOf(4), room, 4000).laugh;
    const payload = finalTake({ ...ids, laugh, smile: reportSoFar(takeOf(4), room, 4000).smile });
    expect(payload.laugh).toMatchObject({ pitchHz: null, laughConfidence: null, heardInstead: null });
    expect(inspectEvidence(payload).reason).toBeNull();
  });

  it("doesn't hide a missing laugh or missing measurements", () => {
    expect(inspectEvidence(finalTake({ ...ids, laugh: undefined, smile: undefined })).reason).toMatch("went missing");
    const { smile } = reportSoFar(takeOf(4), room, 4000);
    expect(inspectEvidence(finalTake({ ...ids, laugh: { loudDb: -20 }, smile })).reason).toMatch("went missing");
  });

  it("leaves it to the panel to reject a take that stopped too soon", () => {
    const payload = finalTake({ ...ids, ...reportSoFar(takeOf(1), room, 1000) });
    expect(inspectEvidence(payload).reason).toMatch("keep your face in view");
  });
});

describe("reportEverySecond", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("reports once a second until stopped", async () => {
    const send = vi.fn(async () => {});
    const stop = reportEverySecond(send);
    await vi.advanceTimersByTimeAsync(3000);
    await stop();
    await vi.advanceTimersByTimeAsync(3000);
    expect(send).toHaveBeenCalledTimes(3);
  });

  it("stopping waits for a slow report to land, and never sends two at once", async () => {
    let land = () => {};
    const send = vi.fn(() => new Promise<void>((resolve) => (land = resolve)));
    const stop = reportEverySecond(send);
    await vi.advanceTimersByTimeAsync(3000);
    expect(send).toHaveBeenCalledTimes(1);

    let stopped = false;
    const stopping = stop().then(() => (stopped = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(stopped).toBe(false);
    land();
    await stopping;
    expect(stopped).toBe(true);
  });

  it("a lost report doesn't stop the next one", async () => {
    const send = vi.fn(async () => {
      throw new Error("offline");
    });
    const stop = reportEverySecond(send);
    await vi.advanceTimersByTimeAsync(2000);
    await stop();
    expect(send).toHaveBeenCalledTimes(2);
  });
});

describe("debounceStatus", () => {
  it("waits while reports arrive, then settles", () => {
    expect(debounceStatus({ "wait-for-evidence": "waiting" }, false)).toBeNull();
    expect(debounceStatus({ "wait-for-evidence": "waiting" }, true)?.status).toBe("waiting");
    expect(debounceStatus({ "wait-for-evidence": "completed" }, false)?.status).toBe("settled");
    expect(debounceStatus({ "wait-for-evidence": "timed out" }, true)).toBeNull();
  });
});
