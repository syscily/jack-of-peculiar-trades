import { describe, expect, it, vi } from "vitest";
import { certificateIssued } from "@/inngest/events";
import { finishLaugh } from "@/inngest/functions/finish-laugh";
import { gradeLaugh } from "@/inngest/functions/grade-laugh";
import { panelChair } from "@/inngest/functions/panel-chair";
import { recordLaughTimeline } from "@/inngest/functions/record-laugh-timeline";
import { scheduleRetake } from "@/inngest/functions/schedule-retake";
import { tallyCertificates } from "@/inngest/functions/tally-certificates";
import { reportListener } from "@/lib/listeners";
import { countCertificate, getFile } from "@/lib/store";

it("one certificate starts exactly two functions", () => {
  const all = [gradeLaugh, finishLaugh, recordLaughTimeline, panelChair, scheduleRetake, tallyCertificates];
  const startedBy = (event: unknown) => all.filter((fn) => (fn.opts.triggers as unknown[]).includes(event));
  expect(startedBy(certificateIssued)).toEqual([scheduleRetake, tallyCertificates]);
});

describe("the tally", () => {
  const newId = () => crypto.randomUUID();

  it("counts every laugh, and the straight faces among them", async () => {
    const before = await countCertificate(newId(), false);
    expect(await countCertificate(newId(), true)).toEqual({ laughs: before.laughs + 1, straightFaces: before.straightFaces + 1 });
    expect(await countCertificate(newId(), false)).toEqual({ laughs: before.laughs + 2, straightFaces: before.straightFaces + 1 });
  });

  it.each([true, false])("counts an assessment once, however often the step runs (straight face: %s)", async (kept) => {
    const id = newId();
    const once = await countCertificate(id, kept);
    expect(await countCertificate(id, kept)).toEqual(once);
    expect(await countCertificate(id, kept)).toEqual(once);
  });
});

describe("reportListener", () => {
  const tries = (attempt: number) => ({ attempt, maxAttempts: 4 });
  const stumble = vi.fn(async () => {
    throw new Error("dropped the abacus");
  });

  it("notes a stumble for this listener only, then the recovery", async () => {
    const id = crypto.randomUUID();
    await expect(reportListener("tally-certificates", id, tries(0), stumble)).rejects.toThrow("abacus");
    expect((await getFile(id)).listeners).toEqual({ "tally-certificates": { status: "retrying" } });
    await reportListener("tally-certificates", id, tries(1), async () => {});
    expect((await getFile(id)).listeners).toEqual({ "tally-certificates": { status: "recovered" } });
  });

  it("says when it has given up", async () => {
    const id = crypto.randomUUID();
    await expect(reportListener("schedule-retake", id, tries(3), stumble)).rejects.toThrow();
    expect((await getFile(id)).listeners).toEqual({ "schedule-retake": { status: "failed" } });
  });
});
