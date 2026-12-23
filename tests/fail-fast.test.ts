import { NonRetriableError } from "inngest";
import { describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/assessments/[id]/route";
import { assessmentDismissed } from "@/inngest/events";
import { gradeLaugh } from "@/inngest/functions/grade-laugh";
import { recordDismissal } from "@/inngest/functions/record-dismissal";
import { showStep } from "@/lib/show-step";
import { getFile } from "@/lib/store";
import type { Laugh, Smile } from "@/lib/types";
import { explainDismissal, whyUngradeable } from "@/lib/ungradeable";

const laugh: Laugh = { durationMs: 4000, loudDb: -15, peakDb: -3, pitchHz: 300, laughConfidence: 0.9, heardInstead: "Speech" };
const readings = Array.from({ length: 50 }, (_, i) => ({ atMs: i * 100, smile: 0.1 }));
const smile: Smile = { maxSmile: 0.1, smileTimeline: readings };
const music = { ...laugh, laughConfidence: 0.01, heardInstead: "Music" };
const facingUntil = (ms: number) => ({ ...smile, smileTimeline: readings.filter(({ atMs }) => atMs <= ms) });
const { laughConfidence: _, ...unclassified } = laugh;

const BROKEN = ["missing or broken data", "Sample rejected: some of its measurements never arrived."];
const SILENCE = ["silence", "Sample rejected: too quiet or too brief to measure."];
const TOO_LOUD = ["nothing louder than the room", "Sample rejected: the room was as loud as the laugh. Try somewhere quieter, or laugh over it."];
const NO_FACE = ["no face in view", "Sample rejected: no face in view. The Lab needs to see you not smiling."];
const ungradeable = [
  ["music", { laugh: music, smile }, "sounded like music", "Sample rejected: contaminated with music."],
  ["music that never stops", { laugh: { ...music, durationMs: 0 }, smile }, "sounded like music", "Sample rejected: contaminated with music."],
  ["speech", { laugh: { ...laugh, laughConfidence: 0 }, smile }, "sounded like speech", "Sample rejected: contaminated with speech."],
  ["an unnamed sound", { laugh: { ...music, heardInstead: null }, smile }, "not laughter", "Sample rejected: not recognized as laughter."],
  ["silence", { laugh: { ...laugh, durationMs: 0, loudDb: -100, peakDb: -100 }, smile }, ...SILENCE],
  ["a laugh no louder than the room", { laugh: { ...laugh, durationMs: 0, loudDb: -100 }, smile }, ...TOO_LOUD],
  ["a take too short to be a laugh", { laugh: { ...laugh, durationMs: 150 }, smile }, ...SILENCE],
  ["no face", { laugh, smile: { maxSmile: 0, smileTimeline: [] } }, ...NO_FACE],
  ["a face for less than half of it", { laugh, smile: facingUntil(2000) }, ...NO_FACE],
  ["no laugh", { laugh: null, smile }, ...BROKEN],
  ["no smile", { laugh, smile: null }, ...BROKEN],
  ["a missing measurement", { laugh: unclassified, smile }, ...BROKEN],
] as [string, { laugh: unknown; smile: unknown }, string, string][];

const gradeable: [string, { laugh: unknown; smile: unknown }][] = [
  ["a laugh with a face", { laugh, smile }],
  ["a laugh it's barely sure of", { laugh: { ...music, laughConfidence: 0.02 }, smile }],
  ["a sound that couldn't be classified", { laugh: { ...laugh, laughConfidence: null, heardInstead: null }, smile }],
  ["a face for just over half of it", { laugh, smile: facingUntil(3000) }],
];

type Handler = { fn: (context: object) => Promise<unknown> };

/** Runs the real grade-laugh as far as check-evidence, with the evidence already in. */
async function gradeUntilChecked(evidence: { laugh: unknown; smile: unknown }) {
  const assessmentId = crypto.randomUUID();
  const reachedMeasuring = new Error("reached measure-laugh");
  const step = {
    run: (id: string, work: () => unknown) => {
      if (id === "measure-laugh") throw reachedMeasuring;
      return work();
    },
    waitForEvent: async () => ({ data: evidence }),
    score: async () => {},
  };
  const { fn } = gradeLaugh as unknown as Handler;
  const event = { data: { assessmentId, apprenticeId: "jack" } };
  const error = await fn({ event, step, attempt: 0, maxAttempts: 5 }).catch((thrown: Error) => thrown);
  return { assessmentId, error: error as Error, passed: error === reachedMeasuring };
}

/** Fails a run with this error, and returns the event that onFailure announces. */
async function announce(message: string, assessmentId: string = crypto.randomUUID()) {
  const sendEvent = vi.fn();
  const onFailure = gradeLaugh.opts.onFailure as unknown as (context: object) => Promise<void>;
  await onFailure({
    event: { data: { event: { data: { assessmentId, apprenticeId: "jack" } } } },
    error: new Error(message),
    step: { sendEvent },
  });
  expect(sendEvent).toHaveBeenCalledOnce();
  return sendEvent.mock.calls[0][1];
}

/** Then hands that event to record-dismissal, and returns what the file says. */
async function dismiss(message: string) {
  const event = await announce(message);
  const step = { run: (_: string, work: () => unknown) => work() };
  await (recordDismissal as unknown as Handler).fn({ event, step });
  return (await getFile(event.data.assessmentId)).assessment;
}

describe.each(ungradeable)("%s", (_name, evidence, reason, wording) => {
  it("has a reason it can't be graded", () => expect(whyUngradeable(evidence)).toBe(reason));

  it("fails fast at check-evidence", async () => {
    const { error, assessmentId } = await gradeUntilChecked(evidence);
    expect(error).toBeInstanceOf(NonRetriableError);
    expect(error.message).toBe(reason);
    const { steps, attempts } = await getFile(assessmentId);
    expect([steps["check-evidence"], attempts["check-evidence"]]).toEqual(["failed fast", 1]);
  });

  it("is dismissed on the page before onFailure runs", async () => {
    const { assessmentId } = await gradeUntilChecked(evidence);
    const response = await GET(new Request("http://lab"), { params: Promise.resolve({ id: assessmentId }) });
    expect((await response.json()).assessment).toMatchObject({ status: "dismissed", dismissal: wording });
  });

  it("is explained in the guild's words", async () => {
    expect(await dismiss(reason)).toEqual({ status: "dismissed", dismissal: wording });
  });
});

it.each(gradeable)("%s can be graded", async (_name, evidence) => {
  expect(whyUngradeable(evidence)).toBeNull();
  expect((await gradeUntilChecked(evidence)).passed).toBe(true);
});

it("keeps the original error for broken data, and only for that", async () => {
  const broken = await gradeUntilChecked({ laugh: { ...laugh, loudDb: 12 }, smile });
  expect(broken.error.cause).toEqual(new Error("laugh.loudDb is missing or impossible"));
  expect((await gradeUntilChecked({ laugh: music, smile })).error.cause).toBeUndefined();
});

it("onFailure only announces the dismissal, and leaves the file alone", async () => {
  const assessmentId = crypto.randomUUID();
  expect(await announce("silence", assessmentId)).toMatchObject({
    name: "assessment.dismissed",
    id: `dismissed-${assessmentId}`,
    data: { assessmentId, apprenticeId: "jack", reason: "Sample rejected: too quiet or too brief to measure." },
  });
  expect((await getFile(assessmentId)).assessment).toBeNull();
  expect(recordDismissal.opts.triggers).toEqual([assessmentDismissed]);
});

it("record-dismissal leaves a dismissal that's already written down", async () => {
  const { assessmentId } = await gradeUntilChecked({ laugh: music, smile });
  const step = { run: (_: string, work: () => unknown) => work() };
  await (recordDismissal as unknown as Handler).fn({ event: { data: { assessmentId, reason: "Something else." } }, step });
  expect((await getFile(assessmentId)).assessment?.dismissal).toBe("Sample rejected: contaminated with music.");
});

it("never shows an unexpected error to the apprentice", async () => {
  const raw = 'ERR max requests limit exceeded, command was: ["set","file:123"]';
  expect((await dismiss(raw))?.dismissal).toBe("The Lab has mislaid your sample. That was our doing, not yours.");
  expect(explainDismissal("")).not.toBe("");
});

describe("showStep", () => {
  const flaky = vi.fn(async () => {
    throw new Error("storage blinked");
  });
  const statusAfter = async (attempt: number, work: () => Promise<unknown>) => {
    const id = crypto.randomUUID();
    await showStep(id, "s", { attempt, maxAttempts: 5 }, work).catch(() => {});
    const { steps, attempts } = await getFile(id);
    return [steps.s, attempts.s];
  };

  it("tells a stumble from giving up", async () => {
    expect(await statusAfter(0, flaky)).toEqual(["retrying", 1]);
    expect(await statusAfter(1, async () => {})).toEqual(["completed", 2]);
    expect(await statusAfter(4, flaky)).toEqual(["failed", 5]);
  });
});
