import { describe, expect, it, vi } from "vitest";
import { inngest } from "@/inngest/client";
import { gradeLaugh } from "@/inngest/functions/grade-laugh";
import { scoreTake2 } from "@/inngest/functions/score-take-2";
import { GENERIC_TIPS, TAILORED_TIPS } from "@/lib/halftime";
import { getFile } from "@/lib/store";

type Handler = { fn: (context: object) => Promise<unknown> };
type Variant = "tailored" | "generic";
type Experiment = { variants: Record<Variant, () => Promise<string>> };

const face = (smile: number) => ({ maxSmile: smile, smileTimeline: Array.from({ length: 50 }, (_, i) => ({ atMs: i * 100, smile })) });
const loud = { durationMs: 1500, loudDb: -16, peakDb: -3, pitchHz: 300, laughConfidence: 0.9, heardInstead: null };

/** Runs the real grade-laugh, with this kind of tip, and notes everything it asks of Inngest, in order. */
async function grade({ variant = "generic", smile = 0, ...data }: { variant?: Variant; smile?: number; smiledLastTime?: boolean }) {
  const assessmentId = crypto.randomUUID();
  const order: string[] = [];
  const scores: Record<string, unknown> = {};
  const sent: { data: { tip: string } }[] = [];
  const defer = vi.fn((id: string, _options: object) => void order.push(id));
  const step = {
    run: async (id: string, work: () => unknown) => (order.push(id), work()),
    score: async (_: string, { name, value }: { name: string; value: unknown }) => void (scores[name] = value),
    invoke: async () => "Hm.",
    waitForEvent: async () => ({ data: { laugh: loud, smile: face(smile) } }),
    sendEvent: async (id: string, event: (typeof sent)[number]) => (order.push(id), sent.push(event)),
  };
  const group = {
    experiment: async (experimentName: string, { variants }: Experiment) => ({
      result: await variants[variant](),
      experimentRef: { experimentName, variant },
    }),
  };
  const event = { data: { assessmentId, apprenticeId: "jack", smiledLastTime: false, midPractice: false, ...data } };
  await (gradeLaugh as unknown as Handler).fn({ event, step, group, defer, attempt: 0, maxAttempts: 5 });
  return { order, scores, tip: (await getFile(assessmentId)).assessment?.tip, sentTip: sent[0].data.tip, defer };
}

describe("the halftime tip", () => {
  it.each([
    ["tailored", TAILORED_TIPS.quieter],
    ["generic", GENERIC_TIPS],
  ] as const)("%s: comes from the right list, is saved, and travels with the certificate", async (variant, tips) => {
    const { tip, sentTip, defer } = await grade({ variant });
    expect(tips).toContain(tip);
    expect(sentTip).toBe(tip);
    expect(defer.mock.calls[0][1]).toMatchObject({ experiment: { experimentName: "halftime-tip", variant } });
  });

  it("is picked after the assignment, and before the certificate is announced", async () => {
    const { order } = await grade({ variant: "tailored" });
    expect(order.filter((id) => id.startsWith("measure-"))).toEqual(["measure-laugh", "measure-smile", "measure-mouth"]);
    expect(order.slice(order.indexOf("choose-assignment"))).toEqual([
      "choose-assignment",
      "pick-tailored-tip",
      "issue-certificate",
      "announce-certificate",
      "score-take-2",
    ]);
  });
});

describe("face-held-after-advice", () => {
  it("is only scored for someone who was held for advice", async () => {
    expect((await grade({ smiledLastTime: false })).scores).not.toHaveProperty("face-held-after-advice");
    expect((await grade({ smiledLastTime: true })).scores).toHaveProperty("face-held-after-advice", true);
    expect((await grade({ smiledLastTime: true, smile: 0.8 })).scores).toHaveProperty("face-held-after-advice", false);
  });
});

describe("take 2's scores", () => {
  const assignment = { trait: "loudness", before: -16, target: -22 };

  /** Runs the real scorer, and returns what it credited, and to what. */
  async function score(variant: Variant, attempt: object | null) {
    const credited = vi.fn(async (_score: { name: string; value: unknown }) => {});
    Object.defineProperty(inngest, "score", { configurable: true, value: { experiment: credited } });
    const experiment = { experimentName: "halftime-tip", variant };
    const step = { run: (_: string, work: () => unknown) => work(), waitForEvent: async () => attempt && { data: attempt } };
    const event = { data: { assessmentId: crypto.randomUUID(), assignment } };
    const parents = [{ runId: "take-1", experiment }];
    await (scoreTake2 as unknown as Handler).fn({ event, step, parents, attempt: 0, maxAttempts: 4 });
    for (const [options] of credited.mock.calls) expect(options).toMatchObject({ runId: "take-1", experiment });
    return Object.fromEntries(credited.mock.calls.map(([{ name, value }]) => [name, value]));
  }

  it("are credited to the kind of tip, for a hit and for each kind of miss", async () => {
    const quieter = { ...loud, loudDb: -25 };
    const all = { "took-take-2": true, "reached-target": true, "kept-straight-face": true, "hit-target": true, "moved-toward-target": true };
    expect(await score("tailored", { laugh: quieter, smile: face(0) })).toEqual(all);
    expect(await score("generic", { laugh: loud, smile: face(0) })).toEqual({
      ...all,
      "reached-target": false,
      "hit-target": false,
      "moved-toward-target": false,
    });
    const nearly = { ...loud, loudDb: -20 };
    expect(await score("generic", { laugh: nearly, smile: face(0.8) })).toEqual({
      ...all,
      "reached-target": false,
      "kept-straight-face": false,
      "hit-target": false,
    });
    expect(await score("generic", { laugh: quieter, smile: face(0.8) })).toEqual({ ...all, "kept-straight-face": false, "hit-target": false });
  });

  it("only say that there was no take 2, if there wasn't", async () => {
    expect(await score("tailored", null)).toEqual({ "took-take-2": false });
  });
});
