import { NonRetriableError } from "inngest";
import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/assessments/[id]/attempt/route";
import { inngest } from "@/inngest/client";
import { assignmentAttempted, attemptRejected } from "@/inngest/events";
import { functions } from "@/inngest/functions";
import { rejectAttempt } from "@/inngest/functions/reject-attempt";
import type { Trait } from "@/lib/assignment";
import { getFile, getLog, saveAssessment, saveStepStatus } from "@/lib/store";

const laugh = { durationMs: 1500, loudDb: -16, peakDb: -3, pitchHz: 300, laughConfidence: 0.9, heardInstead: null };
const smile = { maxSmile: 0, smileTimeline: Array.from({ length: 50 }, (_, i) => ({ atMs: i * 100, smile: 0 })) };
const music = { ...laugh, laughConfidence: 0.01, heardInstead: "Music" };

const send = vi.spyOn(inngest, "send");
beforeEach(() => void send.mockReset().mockResolvedValue({ ids: [] }));

/** Opens Trial 2 in a new session, and hands this in. */
async function handIn(evidence: object, trait: Trait = "length") {
  const id = crypto.randomUUID();
  await saveAssessment(id, { assessmentId: id, apprenticeId: "jack", status: "issued", assignment: { trait, before: 3200, target: 1600 } });
  await saveStepStatus(id, "wait-for-attempt", "waiting");
  const request = new Request("http://lab", { method: "POST", body: JSON.stringify({ apprenticeId: "jack", ...evidence }) });
  const response = await POST(request, { params: Promise.resolve({ id }) });
  return { id, status: response.status, body: await response.json() };
}

/** Runs the real reject-attempt on the event the route sent. */
async function runRejection() {
  const event = send.mock.calls[0][0] as unknown as { name: string; data: object };
  expect(event.name).toBe(attemptRejected.event);
  const step = { run: (_: string, work: () => unknown) => work() };
  const { fn } = rejectAttempt as unknown as { fn: (context: object) => Promise<unknown> };
  return fn({ event, step, runId: "r", attempt: 0, maxAttempts: 4 }).catch((error: Error) => error);
}

it.each([
  ["music", { laugh: music, smile }, "length", "Sample rejected: contaminated with music."],
  ["no face", { laugh, smile: { maxSmile: 0, smileTimeline: [] } }, "length", "no face in view"],
  ["no pitch, when that's what is measured", { laugh: { ...laugh, pitchHz: null }, smile }, "pitch", "no clear pitch detected"],
  ["missing data", { smile }, "length", "some of its measurements never arrived"],
] as [string, object, Trait, string][])("a Trial 2 with %s fails fast, and may be repeated", async (_, evidence, trait, wording) => {
  const { id, status, body } = await handIn(evidence, trait);
  expect(status).toBe(422);
  expect(body.error).toContain(wording);
  expect(body.error).toContain("You may repeat Trial 2.");

  expect(await runRejection()).toBeInstanceOf(NonRetriableError);
  const log = await getLog(id);
  expect(log.map(({ primitive }) => primitive)).toEqual(["Fail fast"]);
  expect(log[0]).toMatchObject({ detail: "reject-attempt · check-attempt" });
  expect(log[0].line).toContain(wording);

  const { assessment, steps } = await getFile(id);
  expect(assessment?.status).toBe("issued");
  expect(steps["wait-for-attempt"]).toBe("waiting");
});

it("a good Trial 2 goes to the scorer, and nothing is rejected", async () => {
  const { status } = await handIn({ laugh, smile });
  expect(status).toBe(202);
  expect(send).toHaveBeenCalledOnce();
  expect(send.mock.calls[0][0]).toMatchObject({ name: assignmentAttempted.event });
});

it("still says why if Inngest can't be reached", async () => {
  send.mockRejectedValue(new Error("offline"));
  expect((await handIn({ laugh: music, smile })).status).toBe(422);
});

it("doesn't pass on an oversized sample", async () => {
  expect((await handIn({ laugh: "ha".repeat(20_000), smile })).status).toBe(413);
  expect(send).not.toHaveBeenCalled();
});

it("is served to Inngest", () => expect(functions).toContain(rejectAttempt));
