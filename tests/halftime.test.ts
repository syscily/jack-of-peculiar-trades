import { describe, expect, it } from "vitest";
import { GENERIC_TIPS, pickTip, secondsLeft, TAILORED_TIPS } from "@/lib/halftime";
import { retakeStatus, tallyStatus, wasReplaced } from "@/lib/progress";
import type { Assessment, ListenerReports } from "@/lib/types";

const wakeAt = "2026-12-23T12:00:10.000Z";
const start = Date.parse("2026-12-23T12:00:00.000Z");
const progress = (fields: Partial<Assessment>, listeners: ListenerReports = {}) => ({
  assessment: { assessmentId: "a", status: "issued" as const, wakeAt, ...fields },
  listeners,
});
const status = (fields: Partial<Assessment>) => retakeStatus(progress(fields), () => "12:00:10");

describe("the coach's tips", () => {
  it.each(Object.entries(TAILORED_TIPS))("has two or three of its own for %s", (_direction, tips) => {
    expect(tips.length === 2 || tips.length === 3).toBe(true);
    for (const tip of tips) expect(GENERIC_TIPS).not.toContain(tip);
  });

  it("never hints at a direction in a generic one", () => {
    for (const tip of GENERIC_TIPS) expect(tip).not.toMatch(/loud|quiet|long|short|high|low|deep|burst|pace/i);
  });

  it("picks any of the tips it's given, and nothing else", () => {
    const picked = Array.from({ length: 60 }, (_, i) => pickTip(GENERIC_TIPS, () => i / 60));
    expect(new Set(picked)).toEqual(new Set(GENERIC_TIPS));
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
    expect(both({})).toEqual(["sleeping", "running"]);
    const done = { status: "done", laughs: 41, straightFaces: 12 } as const;
    expect(both({ "tally-certificates": done })).toEqual(["sleeping", "done"]);
    expect(tallyStatus(progress({}, { "tally-certificates": done }))?.about).toBe(
      "Counted. Laughs graded so far: 41. Straight faces kept: 12.",
    );
  });

  it("stumble on their own", () => {
    expect(both({ "tally-certificates": { status: "retrying" } })).toEqual(["sleeping", "retrying"]);
    expect(both({ "schedule-retake": { status: "failed" } })).toEqual(["failed", "running"]);
    expect(both({ "schedule-retake": { status: "recovered" } })).toEqual(["sleeping", "running"]);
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
