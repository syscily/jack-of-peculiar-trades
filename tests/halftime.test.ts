import { describe, expect, it } from "vitest";
import { GENERIC_TIPS, pickTip, secondsLeft, TAILORED_TIPS } from "@/lib/halftime";
import { wasReplaced } from "@/lib/progress";
import type { Assessment } from "@/lib/types";

const wakeAt = "2026-12-23T12:00:10.000Z";
const start = Date.parse("2026-12-23T12:00:00.000Z");
const assessment = (fields: Partial<Assessment>) => ({ assessmentId: "a", status: "issued" as const, wakeAt, ...fields });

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

describe("wasReplaced", () => {
  it("is only for assessments that never got a result", () => {
    expect(wasReplaced(assessment({ status: "waiting", replaced: true }))).toBe(true);
    expect(wasReplaced(assessment({ replaced: true }))).toBe(false);
    expect(wasReplaced(assessment({ status: "waiting" }))).toBe(false);
    expect(wasReplaced(null)).toBe(false);
  });
});
