import { beforeEach, describe, expect, it } from "vitest";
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
    await Promise.all([saveAssessment(id, { tip: "Hands in." }), saveStepStatus(id, "wait-for-attempt", "waiting")]);
    const { assessment, steps } = await getFile(id);
    expect([assessment?.tip, steps["wait-for-attempt"]].filter(Boolean)).toHaveLength(1);
  });

  it("can't lose the page's notes, which are kept beside it", async () => {
    await saveAssessment(id, { status: "issued", take2: "opened" });
    await Promise.all([addNote(id, { take2: "started early" }), saveAssessment(id, { tip: "Hands in." })]);
    await addNote(id, { replaced: true });
    expect((await getFile(id)).assessment).toEqual({
      status: "issued",
      take2: "started early",
      replaced: true,
      tip: "Hands in.",
    });
  });
});

it("remembers an apprentice's last assessment", async () => {
  expect(await recordVisit(id, "first")).toBeNull();
  expect(await recordVisit(id, "second")).toBe("first");
});
