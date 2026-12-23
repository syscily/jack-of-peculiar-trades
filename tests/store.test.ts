import { beforeEach, describe, expect, it } from "vitest";
import { ONE_CLERK } from "@/inngest/concurrency";
import { gradeLaugh } from "@/inngest/functions/grade-laugh";
import { panelChair } from "@/inngest/functions/panel-chair";
import { recordDismissal } from "@/inngest/functions/record-dismissal";
import { recordLaughTimeline } from "@/inngest/functions/record-laugh-timeline";
import { scheduleRetake } from "@/inngest/functions/schedule-retake";
import { scoreTake2 } from "@/inngest/functions/score-take-2";
import { addNote, getFile, recordVisit, saveAssessment, saveStepStatus } from "@/lib/store";

let id: string;
beforeEach(() => void (id = crypto.randomUUID()));

describe("an assessment's file", () => {
  it("doesn't exist until something is written", async () => {
    expect(await getFile(id)).toEqual({ assessment: null, steps: {}, attempts: {}, listeners: {} });
  });

  it("keeps what earlier writes said, when they take turns", async () => {
    await saveAssessment(id, { status: "waiting" });
    await saveStepStatus(id, "open-assessment", "completed");
    await saveAssessment(id, { deadpanScore: 0.96 });
    await saveStepStatus(id, "check-evidence", "running");
    expect(await getFile(id)).toEqual({
      assessment: { status: "waiting", deadpanScore: 0.96 },
      steps: { "open-assessment": "completed", "check-evidence": "running" },
      attempts: {},
      listeners: {},
    });
  });

  it("loses a change when two writers don't take turns, which is why there's one clerk", async () => {
    await Promise.all([saveAssessment(id, { speech: "Hands in." }), saveStepStatus(id, "wait-for-attempt", "waiting")]);
    const { assessment, steps } = await getFile(id);
    expect([assessment?.speech, steps["wait-for-attempt"]].filter(Boolean)).toHaveLength(1);
  });

  it("can't lose the page's notes, which are kept beside it", async () => {
    await saveAssessment(id, { status: "issued", take2: "opened" });
    await Promise.all([addNote(id, { take2: "started early" }), saveAssessment(id, { speech: "Hands in." })]);
    await addNote(id, { replaced: true });
    expect((await getFile(id)).assessment).toEqual({
      status: "issued",
      take2: "started early",
      replaced: true,
      speech: "Hands in.",
    });
  });
});

const writers = [gradeLaugh, panelChair, recordDismissal, recordLaughTimeline, scheduleRetake, scoreTake2];

it.each(writers)("every function that writes to the file shares one clerk", (fn) => {
  expect(fn.opts.concurrency).toEqual(ONE_CLERK);
});

it("remembers an apprentice's last assessment", async () => {
  expect(await recordVisit(id, "first")).toBeNull();
  expect(await recordVisit(id, "second")).toBe("first");
});
