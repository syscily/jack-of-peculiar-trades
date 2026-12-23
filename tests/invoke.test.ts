import { NonRetriableError } from "inngest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { gradeLaugh } from "@/inngest/functions/grade-laugh";
import { panelChair } from "@/inngest/functions/panel-chair";
import { getFile } from "@/lib/store";
import { CHAIR_UNAVAILABLE, writeVerdict } from "@/lib/verdict";

type Handler = { fn: (context: object) => Promise<unknown> };
type Invoke = (id: string, options: { data: object; timeout: string }) => Promise<unknown>;

const evidence = {
  laugh: { durationMs: 4000, loudDb: -15, peakDb: -3, pitchHz: 300, laughConfidence: 0.9, heardInstead: null },
  smile: { maxSmile: 0.1, smileTimeline: Array.from({ length: 50 }, (_, i) => ({ atMs: i * 100, smile: 0.1 })) },
};
const run = (_: string, work: () => unknown) => work();

const askChair = (chair: unknown, data: object) =>
  (chair as Handler).fn({ event: { data }, step: { run }, attempt: 2, maxAttempts: 3 });

/** Runs the real grade-laugh from start to finish, with this answer from the chair. */
async function grade(invoke: Invoke) {
  const assessmentId = crypto.randomUUID();
  const sendEvent = vi.fn();
  const step = { run, invoke, sendEvent, score: async () => {}, waitForEvent: async () => ({ data: evidence }) };
  const group = {
    experiment: async (_: string, { variants }: { variants: { generic: () => Promise<unknown> } }) => ({ result: await variants.generic() }),
  };
  const event = { data: { assessmentId, apprenticeId: "jack" } };
  const outcome = await (gradeLaugh as unknown as Handler).fn({ event, step, group, defer: () => {}, attempt: 0, maxAttempts: 5 });
  const { assessment, steps } = await getFile(assessmentId);
  const { assessmentId: _, ...certificate } = assessment!;
  const [, announcement] = sendEvent.mock.calls[0];
  return { assessmentId, certificate, steps, outcome, announcement };
}

const answers: Invoke = (_, { data }) => askChair(panelChair, data);

it("puts the chair's verdict on the certificate", async () => {
  const { certificate, steps, announcement } = await grade(answers);
  expect(certificate.verdict).toBe(writeVerdict({ laughCertainty: 1, maxSmile: 0.1 }));
  expect(announcement.data.verdict).toBe(certificate.verdict);
  expect(steps["ask-panel-chair"]).toBe("completed");
});

it("gives the certificate's event an id of its own, so a duplicate is ignored", async () => {
  const { announcement, assessmentId } = await grade(answers);
  expect(announcement).toMatchObject({ name: "certificate.issued", id: `certificate-${assessmentId}` });
});

it("sends the listeners whose certificate it is, and the marks for each subject", async () => {
  const { announcement } = await grade(answers);
  expect(announcement.data).toMatchObject({ apprenticeId: "jack", deadpanScore: 0.93, straightFacePoints: 63, laughterPoints: 30 });
});

describe.each([
  ["runs out of retries", "The chair fell over."],
  ["runs out of time", "Timed out waiting for function to complete"],
])("when the chair %s", (_name, message) => {
  const fails: Invoke = async () => {
    throw new NonRetriableError(message);
  };

  it("the marks stand, and everything but the verdict is the same", async () => {
    const normal = await grade(answers);
    const without = await grade(fails);
    expect(without.certificate).toEqual({ ...normal.certificate, verdict: CHAIR_UNAVAILABLE, tip: expect.any(String) });
    expect(without.certificate).toMatchObject({ status: "issued", deadpanScore: normal.certificate.deadpanScore });
    expect(without.outcome).toMatchObject({ outcome: "certificate issued" });
    expect(without.announcement.data.verdict).toBe(CHAIR_UNAVAILABLE);
    expect(without.steps["ask-panel-chair"]).toBe("unavailable");
  });
});

it("waits less time than the page does", async () => {
  const invoke = vi.fn(answers);
  await grade(invoke);
  expect(invoke.mock.calls[0][1].timeout).toBe("30s");
});

describe("FLAKY_CHAIR", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });
  const chairIn = async (environment: string) => {
    vi.stubEnv("FLAKY_CHAIR", "1");
    vi.stubEnv("NODE_ENV", environment);
    vi.resetModules();
    const { panelChair: chair } = await import("@/inngest/functions/panel-chair");
    return askChair(chair, { assessmentId: crypto.randomUUID(), laughCertainty: 1, maxSmile: 0 });
  };

  it("makes the chair fail in development", async () => {
    await expect(chairIn("development")).rejects.toThrow("fell over");
  });

  it("does nothing in production", async () => {
    expect(await chairIn("production")).toMatch("unmoved face");
  });
});
