import { describe, expect, it } from "vitest";
import { pickSpeech, secondsLeft, SPEECHES } from "@/lib/halftime";
import { retakeStatus, tallyStatus, wasReplaced } from "@/lib/progress";
import type { Assessment, ListenerReports } from "@/lib/types";

const DIRECTIONS = ["louder", "quieter", "longer", "shorter", "higher", "lower"];
const wakeAt = "2026-12-23T12:00:10.000Z";
const start = Date.parse("2026-12-23T12:00:00.000Z");
const progress = (fields: Partial<Assessment>, listeners: ListenerReports = {}) => ({
  assessment: { assessmentId: "a", status: "issued" as const, wakeAt, ...fields },
  listeners,
});
const status = (fields: Partial<Assessment>) => retakeStatus(progress(fields), () => "12:00:10");

describe("pickSpeech", () => {
  it.each(DIRECTIONS)("only picks lines that suit %s", (direction) => {
    const picked = new Set(Array.from({ length: 50 }, (_, i) => pickSpeech(direction, () => i / 50)));
    const suitable = SPEECHES.filter((s) => !s.direction || s.direction === direction).map((s) => s.line);
    expect([...picked].sort()).toEqual([...suitable].sort());
    expect(SPEECHES.some((s) => s.direction === direction)).toBe(true);
  });
});

describe("secondsLeft", () => {
  it("counts down to the stored wake time, wherever the page picks it up", () => {
    expect(secondsLeft(wakeAt, start)).toBe(10);
    expect(secondsLeft(wakeAt, start + 6_200)).toBe(4);
    expect(secondsLeft(wakeAt, start + 9_999)).toBe(1);
  });

  it("stops at zero, and never shows more than halftime", () => {
    expect(secondsLeft(wakeAt, start + 60_000)).toBe(0);
    expect(secondsLeft(wakeAt, start - 60_000)).toBe(10);
  });
});

describe("retakeStatus", () => {
  it("has nothing to say before halftime", () => {
    expect(status({ wakeAt: undefined })).toBeNull();
    expect(retakeStatus({ assessment: null, listeners: {} }, String)).toBeNull();
  });

  it("sleeps, then says whether it woke up or what cancelled it", () => {
    expect(status({})).toEqual({ status: "sleeping", about: "Sleeping until 12:00:10." });
    expect(status({ take2: "opened" })?.about).toBe("Woke up, take 2 open.");
    expect(status({ take2: "started early" })?.about).toBe("Cancelled by retake.started-early.");
    expect(status({ replaced: true })?.about).toBe("Cancelled by assessment.started.");
  });
});

describe("the certificate's two listeners", () => {
  const both = (listeners: ListenerReports) => {
    const now = progress({}, listeners);
    return [retakeStatus(now, String)?.status, tallyStatus(now)?.status];
  };

  it("progress on their own", () => {
    expect(tallyStatus(progress({ status: "grading" }))).toBeNull();
    expect(both({})).toEqual(["sleeping", "batched"]);
    const done = { status: "done", batchSize: 2, laughs: 41, straightFaces: 12 } as const;
    expect(both({ "tally-certificates": done })).toEqual(["sleeping", "done"]);
    expect(tallyStatus(progress({}, { "tally-certificates": done }))?.about).toBe(
      "Counted in a batch of 2. All laughs so far: 41 graded, 12 straight-faced.",
    );
  });

  it("stumble on their own", () => {
    expect(both({ "tally-certificates": { status: "retrying" } })).toEqual(["sleeping", "retrying"]);
    expect(both({ "schedule-retake": { status: "failed" } })).toEqual(["failed", "batched"]);
    expect(both({ "schedule-retake": { status: "recovered" } })).toEqual(["sleeping", "batched"]);
  });
});

describe("wasReplaced", () => {
  it("is only for assessments that never got a result", () => {
    expect(wasReplaced(progress({ status: "waiting", replaced: true }).assessment)).toBe(true);
    expect(wasReplaced(progress({ replaced: true }).assessment)).toBe(false);
    expect(wasReplaced(progress({ status: "waiting" }).assessment)).toBe(false);
    expect(wasReplaced(null)).toBe(false);
  });
});
