import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReportCard } from "@/components/Certificate";
import type { Marks } from "@/lib/types";

const laugh = { durationMs: 2100, loudDb: -28, peakDb: -12, pitchHz: 300, laughConfidence: 0.4 as number | null, heardInstead: null };
const readings = [1000, 2000, 3000].map((elapsedMs) => ({ elapsedMs, laugh: 0.7, smile: 0.1 }));
const take = {
  assessmentId: "a",
  apprenticeId: "jack",
  status: "issued" as const,
  laugh,
  laughCertainty: 0.9,
  maxSmile: 0,
  maxSmileAtMs: 0,
  deadpanScore: 0.97,
  verdict: "Hm.",
  timeline: { readings, received: 3, writes: 1, savedRuns: ["run"] },
};

const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
const cardFor = (changes: Partial<typeof take> = {}, earlier: Marks[] = []) =>
  text(renderToStaticMarkup(createElement(ReportCard, { assessment: { ...take, ...changes }, earlier })));

describe("the results", () => {
  it("says which trial it grades", () => {
    expect(cardFor()).toContain("Results Trial 1");
  });

  it("shows each subject's letter and points", () => {
    expect(cardFor()).toContain("A+ 97 / 100");
    expect(cardFor()).toContain("Straight face (70%) A+ 70/70");
    expect(cardFor()).toContain("Laughter (30%) A- 27/30");
  });

  it("says nothing about progress on a first assessment", () => {
    expect(cardFor()).not.toMatch(/Since last session|Assessment #|Personal best|compare/);
  });

  it("shows the progress once there's a previous assessment", () => {
    const card = cardFor({}, [{ overall: 85, straightFace: 65, laughter: 20 }]);
    expect(card).toContain("Since last session");
    expect(card).toContain("70/70 ↑ +5");
    expect(card).toContain("27/30 ↑ +7");
  });

  it("calls the laughter unverified only if the classifier couldn't run", () => {
    expect(cardFor({ laugh: { ...laugh, laughConfidence: null } })).toContain("Laughter unverified.");
    expect(cardFor()).not.toContain("unverified");
  });

  it("captions the timeline once", () => {
    expect(cardFor()).toContain("Your face held the whole way.");
    expect(cardFor({ maxSmile: 0.6, maxSmileAtMs: 2300 })).toContain("Your smile crept in at 2.3s.");
  });
});

describe("the readout", () => {
  const lanes = (readings: object[]) =>
    [...renderToStaticMarkup(createElement(ReportCard, { assessment: { ...take, timeline: { ...take.timeline, readings: readings as typeof take.timeline.readings } }, earlier: [] })).matchAll(/aria-label="(\w+), second by second/g)].map(([, lane]) => lane);

  it("has a lane for the mouth, unless the session is from before it was read", () => {
    expect(lanes(readings.map((reading) => ({ ...reading, mouth: 0.2 })))).toEqual(["Laughter", "Smile", "Mouth"]);
    expect(lanes(readings)).toEqual(["Laughter", "Smile"]);
  });
});
