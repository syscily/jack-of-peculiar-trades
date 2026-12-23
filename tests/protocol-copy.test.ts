import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AssignmentReport } from "@/components/AssignmentReport";
import { ProtocolCard } from "@/components/ProtocolCard";
import { UnderTheHood } from "@/components/UnderTheHood";
import { gradeLaugh } from "@/inngest/functions/grade-laugh";
import type { Assignment } from "@/lib/assignment";
import { choseProtocol, type LogEntry } from "@/lib/instrument-log";
import { describeProtocol } from "@/lib/protocol-copy";
import { getFile, saveAssessment } from "@/lib/store";

const FALLBACK = "Asked to adjust one thing for Trial 2.";
const shorter: Assignment = { trait: "length", before: 3500, target: 1700 };
const ASKED = "Asked to make your laugh shorter: target 1.7 s (Trial 1: 3.5 s).";
const hit = { after: 1500, reached: true, smiledAtMs: null, hit: true };
const miss = { after: 2000, reached: false, smiledAtMs: null, hit: false };

const text = (element: Parameters<typeof renderToStaticMarkup>[0]) =>
  renderToStaticMarkup(element).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
const log = (entries: LogEntry[]) =>
  text(createElement(UnderTheHood, { progress: { assessment: null, steps: {}, attempts: {}, listeners: {}, log: entries } }));

describe("describeProtocol", () => {
  it.each<[Assignment, string, string, string]>([
    [{ trait: "loudness", before: -34, target: -28 }, "increase volume", "Make your laugh louder.", "Asked to make your laugh louder: target −28 dB (Trial 1: −34 dB)."],
    [{ trait: "loudness", before: -16, target: -22 }, "reduce volume", "Make your laugh quieter.", "Asked to make your laugh quieter: target −22 dB (Trial 1: −16 dB)."],
    [{ trait: "length", before: 800, target: 1600 }, "extend duration", "Make your laugh longer.", "Asked to make your laugh longer: target 1.6 s (Trial 1: 0.8 s)."],
    [shorter, "shorten duration", "Make your laugh shorter.", ASKED],
    [{ trait: "mouth", before: 4, target: 24 }, "widen mouth", "Open your mouth wider.", "Asked to open your mouth wider: target 24% (Trial 1: 4%)."],
    [{ trait: "mouth", before: 50, target: 30 }, "close mouth", "Keep your mouth more closed.", "Asked to keep your mouth more closed: target 30% (Trial 1: 50%)."],
  ])("%o", (assignment, name, headline, asked) => {
    expect(describeProtocol(assignment)).toEqual({ name, headline, asked });
  });
});

describe("what the trainee was asked to do", () => {
  it("leads the countdown screen", () => {
    expect(text(createElement(ProtocolCard, { assignment: shorter }))).toContain("Make your laugh shorter.");
  });

  it.each([
    ["met", { attempt: hit }],
    ["not met", { attempt: miss }],
    ["never tried", { message: "The Lab notes your absence." }],
  ])("is on Trial 2's card: %s", (_, props) => {
    const card = text(createElement(AssignmentReport, { assignment: shorter, ...props }));
    expect(card).toContain("Protocol: shorten duration");
    expect(card).toContain(ASKED);
    expect(card).not.toContain("different laugh");
  });

  it("reports a missing specimen only when Trial 2 was never tried", () => {
    const absent = text(createElement(AssignmentReport, { assignment: shorter, message: "The Lab notes your absence." }));
    expect(absent).toContain("Specimen not found. It may have smiled and fled. The Lab notes your absence.");
    for (const attempt of [hit, miss]) expect(text(createElement(AssignmentReport, { assignment: shorter, attempt }))).not.toContain("not found");
  });

  it("is in the instrument log once it's been chosen", () => {
    expect(log([{ at: "2026-12-23T12:00:00.000Z", ...choseProtocol(shorter) }])).toContain(ASKED);
    expect(log([])).not.toContain("Asked to");
  });
});

describe("a record with no protocol", () => {
  it("is what an old session that was asked for a pitch becomes", async () => {
    const id = crypto.randomUUID();
    const pitch = { trait: "pitch", before: 193, target: 290 } as unknown as Assignment;
    await saveAssessment(id, { assessmentId: id, assignment: pitch, attempt: hit });
    const { assessment } = await getFile(id);
    expect(assessment).toMatchObject({ assessmentId: id, attempt: hit });
    expect(text(createElement(AssignmentReport, { assignment: assessment?.assignment, attempt: hit }))).toContain(FALLBACK);
  });

  it("still fills the countdown screen", () => {
    const card = text(createElement(ProtocolCard, { tip: "Hands in." }));
    expect(card).toContain(FALLBACK);
    expect(card).toContain("Hands in.");
  });

  it("still gets a card for Trial 2, with only what was recorded", () => {
    const card = text(createElement(AssignmentReport, { attempt: hit }));
    expect(card).toContain(FALLBACK);
    expect(card).toContain("TARGET MET");
    expect(card).toContain("Face Held");
    expect(card).not.toMatch(/Hz|dB|\d s/);
    expect(text(createElement(AssignmentReport, { message: "The Lab notes your absence." }))).toContain(FALLBACK);
  });
});

it("shows, at the end, the protocol that choose-assignment recorded", async () => {
  const assessmentId = crypto.randomUUID();
  const laugh = { durationMs: 3500, loudDb: -30, peakDb: -10, pitchHz: 300, laughConfidence: 0.9, heardInstead: null };
  const smile = { maxSmile: 0, smileTimeline: Array.from({ length: 50 }, (_, i) => ({ atMs: i * 100, smile: 0 })) };
  let chosen: unknown;
  const defer = vi.fn();
  const step = {
    run: async (id: string, work: () => unknown) => {
      const result = await work();
      if (id === "choose-assignment") chosen = result;
      return result;
    },
    score: async () => {},
    invoke: async () => "Hm.",
    waitForEvent: async () => ({ data: { laugh, smile } }),
    sendEvent: async () => {},
  };
  const group = {
    experiment: async (_: string, { variants }: { variants: { generic: () => Promise<string> } }) => ({ result: await variants.generic() }),
  };
  const event = { data: { assessmentId, apprenticeId: "jack", smiledLastTime: false, midPractice: false } };
  const { fn } = gradeLaugh as unknown as { fn: (context: object) => Promise<unknown> };
  await fn({ event, step, group, defer, attempt: 0, maxAttempts: 5 });

  const recorded = (await getFile(assessmentId)).assessment?.assignment;
  expect(recorded).toEqual(chosen);
  expect(defer.mock.calls[0][1].data.assignment).toEqual(chosen);
  const card = text(createElement(AssignmentReport, { assignment: recorded, attempt: hit }));
  expect(card).toContain("Asked to make your laugh shorter: target 1.8 s (Trial 1: 3.5 s).");
});
