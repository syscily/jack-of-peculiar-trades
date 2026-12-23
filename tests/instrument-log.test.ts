import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NonRetriableError } from "inngest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/assessments/[id]/route";
import { UnderTheHood } from "@/components/UnderTheHood";
import { finishLaugh } from "@/inngest/functions/finish-laugh";
import { gradeLaugh } from "@/inngest/functions/grade-laugh";
import { recordLaughTimeline } from "@/inngest/functions/record-laugh-timeline";
import { recordProgress } from "@/inngest/functions/record-progress";
import { scheduleRetake } from "@/inngest/functions/schedule-retake";
import { seatApprentice } from "@/inngest/functions/seat-apprentice";
import { tallyCertificates } from "@/inngest/functions/tally-certificates";
import * as say from "@/lib/instrument-log";
import { noteInLog } from "@/lib/note-in-log";
import { showStep } from "@/lib/show-step";
import * as store from "@/lib/store";
import type { AssessmentResponse } from "@/lib/types";

const run = (fn: unknown, context: object) => (fn as { fn: (context: object) => Promise<unknown> }).fn(context);
const step = (sent: { data: object }[] = []) => ({
  run: (_: string, work: () => unknown) => work(),
  score: async () => {},
  invoke: async () => "Hm.",
  sleepUntil: async () => {},
  sendEvent: async (_: string, event: { data: object }) => void sent.push(event),
});
const inFull = ({ line, measured, rule }: say.Finding) =>
  [line, measured && `MEASURED ${measured}`, rule && `RULE ${rule}`].filter(Boolean).join(" ");
const newId = () => crypto.randomUUID();
const lines = async (id: string) => (await store.getLog(id)).map(({ line }) => line);

afterEach(() => vi.restoreAllMocks());

describe("each primitive's line", () => {
  const NEW = { smiledLastTime: false, midPractice: false };

  it.each([
    [say.oneClerk(), "Concurrency keys", "nothing gets written over. RULE one task per file at a time"],
    [say.settled(2_100), "Debounce", "quiet for 2 seconds. Only your final report counts. MEASURED filed 2.1 s after your last report RULE 2 s of quiet"],
    [say.batched(5), "Batching", "Filed 5 readings in one write."],
    [say.batched(1), "Batching", "Filed 1 reading in one write."],
    [say.laughArrived(9_340), "Wait for event", "Your laugh arrived. MEASURED 9.3 s after your session started"],
    [say.trial2Arrived(12_000), "Wait for event", "Trial 2 arrived. MEASURED after a wait of 12.0 s"],
    [say.nothingArrived("laugh", 60_100), "Wait for event", "No laugh arrived. The Lab stopped waiting. MEASURED waited 60.1 s"],
    [say.nothingArrived("Trial 2", 120_000), "Wait for event", "No Trial 2 arrived. The Lab stopped waiting. MEASURED waited 120.0 s"],
    [say.failedFast("Sample rejected: contaminated with music.", 0), "Fail fast", "contaminated with music. Turned away on attempt 1"],
    [say.measuredLaugh(0.9), "Durable steps", "90 out of 100"],
    [say.measuredSmile(0.04, 1_200), "Durable steps", "4 out of 100, 1.2 s into the trial"],
    [say.measuredMouth(42), "Durable steps", "Mouth opening: 42% on average. Result recorded."],
    [say.measuredMouth(null), "Durable steps", "Mouth opening: no readings."],
    [say.choseProtocol({ trait: "length", before: 3500, target: 1700 }), "Durable steps", "target 1.7 s (Trial 1: 3.5 s). Chosen once"],
    [say.askedBoard(true), "Invoke", "returned the Review Board notes"],
    [say.askedBoard(false), "Invoke", "No notes came back"],
    [say.heardLaughter(false), "Agent evals", "real laugh, no"],
    [say.scoredTrial1(0.89, true), "Agent evals", "results 89/100, straight face kept"],
    [say.drewNote(), "Agent evals", "drawn at random"],
    [say.scoredTrial2({ "took-take-2": true, "hit-target": false }), "Agent evals", "target not met"],
    [say.scoredTrial2({ "took-take-2": false }), "Agent evals", "Trial 2 was not taken"],
    [say.startedByCertificate("record-progress · save-progress", 300), "Fan-out", "started record-progress. MEASURED 0.3 s after it was sent"],
    [say.fellAsleep(), "Sleep and cancel", "went to sleep. RULE 10 s of sleep"],
    [say.wokeUp(10_120), "Sleep and cancel", "opened Trial 2. MEASURED woke after 10.1 s"],
    [say.sentCancel(6_300), "Sleep and cancel", "its cancellation. MEASURED sent with 6.3 s left"],
  ])("%o", (finding, expected, words) => {
    expect(finding.primitive).toBe(expected);
    expect(inFull(finding)).toContain(words);
  });

  it("claims a priority only if it isn't 0, and never blames the throttle for a slow start", () => {
    const seen = (practice: typeof NEW, ms: number | null) => say.intake(practice, ms).map(({ primitive }) => primitive);
    expect(seen(NEW, 600)).toEqual([]);
    expect(seen(NEW, null)).toEqual([]);
    expect(seen(NEW, 8_400)).toEqual([]);
    expect(seen({ ...NEW, smiledLastTime: true }, 10_500)).toEqual(["Priority"]);
    expect(seen({ ...NEW, smiledLastTime: true }, 18_000)).toEqual(["Priority"]);
    expect(seen({ ...NEW, midPractice: true }, 8_400)).toEqual(["Priority"]);
    expect(seen({ ...NEW, midPractice: true }, 600)).toEqual(["Priority"]);
  });

  it("says a mid-session trainee waited, but not why", () => {
    const line = (ms: number) => say.intake({ ...NEW, midPractice: true }, ms)[0].line;
    const start = "You’re mid-session, so you’d be seen ahead of newcomers if there were a line.";
    expect(line(600)).toBe(`${start} There wasn’t.`);
    expect(line(2_000)).toBe(start);
    expect(line(8_400)).toBe(`${start} You waited, but the Lab can’t tell why.`);
  });

  it("leaves out a time it doesn't have", () => {
    expect(say.between(undefined, 5)).toBeNull();
    for (const finding of [say.settled(null), say.laughArrived(null), say.trial2Arrived(null)]) expect(inFull(finding)).not.toMatch(/MEASURED|NaN|null/);
  });
});

describe("writing it down", () => {
  it("adds nothing when the same attempt runs twice, and one entry for a real retry", async () => {
    const id = newId();
    const source = { runId: "r1", stepId: "save-timeline" };
    await noteInLog(id, { ...source, attempt: 0 }, say.batched(5));
    const [first] = await store.getLog(id);
    await noteInLog(id, { ...source, attempt: 0 }, say.batched(5));
    expect(await store.getLog(id)).toEqual([first]);
    await noteInLog(id, { ...source, attempt: 1 }, say.batched(5));
    await noteInLog(id, { ...source, runId: "r2", attempt: 0 }, say.batched(3));
    expect(await store.getLog(id)).toHaveLength(3);
  });

  it("records a stumble and the recovery, but leaves failing fast to its own entry", async () => {
    const id = newId();
    const fail = (error: Error) => async () => Promise.reject(error);
    await showStep(id, "s", { runId: "r", attempt: 0 }, fail(new Error("flaky"))).catch(() => {});
    await showStep(id, "s", { runId: "r", attempt: 1 }, async () => {});
    await showStep(id, "t", { runId: "r", attempt: 0 }, fail(new NonRetriableError("music"))).catch(() => {});
    expect((await lines(id)).map((line) => line.split(".")[0])).toEqual([
      "This step stumbled on attempt 1",
      "This step succeeded on attempt 2",
    ]);
  });

  it("never breaks a run", async () => {
    vi.spyOn(store, "addToLog").mockRejectedValue(new Error("Redis is down"));
    await expect(noteInLog(newId(), { runId: "r", stepId: "s" }, say.oneClerk())).resolves.toBeUndefined();
  });

  it("never breaks the page", async () => {
    const id = newId();
    await store.saveAssessment(id, { assessmentId: id, status: "waiting" });
    vi.spyOn(store, "getLog").mockRejectedValue(new Error("Redis is down"));
    const response = await GET(new Request("http://lab"), { params: Promise.resolve({ id }) });
    expect(await response.json()).toMatchObject({ assessment: { status: "waiting" }, log: [] });
  });
});

describe("the functions", () => {
  const laugh = { durationMs: 1500, loudDb: -16, peakDb: -3, pitchHz: 300, laughConfidence: 0.9, heardInstead: null };
  const smile = { maxSmile: 0, smileTimeline: Array.from({ length: 50 }, (_, i) => ({ atMs: i * 100, smile: 0 })) };
  const people = { apprenticeId: "jack", firstAttempt: true, smiledLastTime: false, midPractice: false };

  it("pass on when the session was asked for, and when the last report was sent", async () => {
    const sent: { data: object }[] = [];
    await run(seatApprentice, { event: { data: { assessmentId: "a", ...people }, ts: 1000 }, step: step(sent) });
    await run(finishLaugh, { event: { data: { assessmentId: "a", apprenticeId: "jack", laugh, smile }, ts: 2000 }, step: step(sent) });
    expect(sent.map(({ data }) => data)).toMatchObject([{ startedAt: 1000 }, { lastReportAt: 2000 }]);
  });

  /** Runs the real grade-laugh on this laugh, and returns the primitives in its log. */
  async function grade(heard: object) {
    const id = newId();
    const evidence = { data: { laugh: { ...laugh, ...heard }, smile, lastReportAt: 10_000 }, ts: 12_100 };
    const group = {
      experiment: async (_: string, { variants }: { variants: { tailored: () => Promise<string> } }) => ({ result: await variants.tailored() }),
    };
    const event = { data: { assessmentId: id, ...people, startedAt: 1000 }, ts: 1500 };
    const context = { event, step: { ...step(), waitForEvent: async () => evidence }, group, defer: () => {}, runId: "r", attempt: 0, maxAttempts: 5 };
    await run(gradeLaugh, context).catch(() => {});
    return { log: await store.getLog(id), primitives: new Set((await store.getLog(id)).map(({ primitive }) => primitive)) };
  }

  it("log a graded laugh, without saying which kind of note it got", async () => {
    const { log, primitives } = await grade({});
    expect(primitives).toEqual(new Set(["Concurrency keys", "Wait for event", "Debounce", "Agent evals", "Durable steps", "Invoke"]));
    expect(log.map(inFull).join()).toContain("MEASURED filed 2.1 s after your last report");
    expect(JSON.stringify(log)).not.toMatch(/tailored|generic/i);
  });

  it("log a rejection, and nothing that would have come after it", async () => {
    const { log, primitives } = await grade({ laughConfidence: 0.01, heardInstead: "Music" });
    expect(primitives).toEqual(new Set(["Concurrency keys", "Wait for event", "Debounce", "Agent evals", "Fail fast"]));
    expect(log.at(-1)?.line).toContain("contaminated with music");
  });

  it("log batching, all three parts of the fan-out, and the sleep", async () => {
    const id = newId();
    const context = { step: step(), attempt: 0, maxAttempts: 4 };
    const reports = [1000, 2000, 3000].map((elapsedMs) => ({ data: { assessmentId: id, reading: { elapsedMs, laugh: 0 } } }));
    await run(recordLaughTimeline, { ...context, events: reports, runId: "batch" });
    const event = {
      ts: Date.now(),
      data: { assessmentId: id, apprenticeId: id, deadpanScore: 0.9, straightFacePoints: 63, laughterPoints: 27, keptStraightFace: true },
    };
    for (const [i, fn] of [scheduleRetake, tallyCertificates, recordProgress].entries()) await run(fn, { ...context, event, runId: `r${i}` });
    const log = await store.getLog(id);
    const count = (name: string) => log.filter(({ primitive }) => primitive === name).length;
    expect([count("Batching"), count("Fan-out"), count("Sleep and cancel")]).toEqual([1, 3, 2]);
    expect(log[0].line).toBe("Filed 3 readings in one write.");
  });
});

describe("the screen", () => {
  const at = (second: number) => `2026-12-23T12:00:0${second}.000Z`;
  const show = (progress: Partial<AssessmentResponse> | null) =>
    renderToStaticMarkup(createElement(UnderTheHood, { progress: progress && { assessment: null, steps: {}, attempts: {}, listeners: {}, ...progress } }))
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ");

  it("counts each primitive once, lists entries newest first, and grays the rest", () => {
    const log = [
      { at: at(1), ...say.oneClerk() },
      { at: at(3), ...say.batched(2) },
      { at: at(2), ...say.batched(5) },
    ];
    const text = show({ log });
    expect(text).toContain("2 of 12 primitives enacted · Latest: Batching");
    const [enacted, notYet] = text.split("Not yet enacted");
    const places = ["Filed 2 readings", "Filed 5 readings", "One clerk"].map((words) => enacted.indexOf(words));
    expect(places).toEqual(places.toSorted((a, b) => a - b));
    expect(places[0]).toBeGreaterThan(0);
    for (const name of say.notYetEnacted(log)) expect(notYet).toContain(`${name} ${say.PRIMITIVES[name]}`);
    expect(notYet).not.toContain("Batching");
  });

  it("starts at 0 of 12", () => {
    expect(show(null)).toContain("0 of 12");
  });

  it("says so if a session has no log", () => {
    const old = show({ assessment: { assessmentId: "a", status: "issued" } });
    expect(old).toContain("No log was kept for this session.");
    expect(old).not.toContain("of 12");
  });
});
