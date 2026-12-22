import { describe, expect, it, vi } from "vitest";
import { certificateIssued } from "@/inngest/events";
import { finishLaugh } from "@/inngest/functions/finish-laugh";
import { gradeLaugh } from "@/inngest/functions/grade-laugh";
import { panelChair } from "@/inngest/functions/panel-chair";
import { scheduleRetake } from "@/inngest/functions/schedule-retake";
import { tallyCertificates } from "@/inngest/functions/tally-certificates";
import { reportListener } from "@/lib/listeners";
import { countCertificates, getFile } from "@/lib/store";

const certificate = (keptStraightFace: boolean) => ({ assessmentId: crypto.randomUUID(), keptStraightFace });

it("one certificate starts exactly two functions", () => {
  const listeners = [gradeLaugh, finishLaugh, panelChair, scheduleRetake, tallyCertificates].filter((fn) =>
    (fn.opts.triggers as unknown[] | undefined)?.includes(certificateIssued),
  );
  expect(listeners).toEqual([scheduleRetake, tallyCertificates]);
});

describe("the tally", () => {
  it("counts laughs and straight faces, and counting a batch again changes nothing", async () => {
    const before = await countCertificates([]);
    const batch = [certificate(true), certificate(false), certificate(true)];
    const after = { laughs: before.laughs + 3, straightFaces: before.straightFaces + 2 };
    expect(await countCertificates(batch)).toEqual(after);
    expect(await countCertificates(batch)).toEqual(after);
  });
});

describe("reportListener", () => {
  const tries = (attempt: number) => ({ attempt, maxAttempts: 4 });
  const stumble = vi.fn(async () => {
    throw new Error("dropped the abacus");
  });

  it("notes a stumble for this listener only, then the recovery", async () => {
    const id = crypto.randomUUID();
    await expect(reportListener("tally-certificates", [id], tries(0), stumble)).rejects.toThrow("abacus");
    expect((await getFile(id)).listeners).toEqual({ "tally-certificates": { status: "retrying" } });
    await reportListener("tally-certificates", [id], tries(1), async () => {});
    expect((await getFile(id)).listeners).toEqual({ "tally-certificates": { status: "recovered" } });
  });

  it("says when it has given up", async () => {
    const id = crypto.randomUUID();
    await expect(reportListener("schedule-retake", [id], tries(3), stumble)).rejects.toThrow();
    expect((await getFile(id)).listeners).toEqual({ "schedule-retake": { status: "failed" } });
  });
});
