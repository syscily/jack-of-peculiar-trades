import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/assessments/[id]/history/route";
import { recordProgress } from "@/inngest/functions/record-progress";
import { progressStatus } from "@/lib/progress";
import { getFile, getHistory, saveAssessment, saveToHistory } from "@/lib/store";

type Handler = { fn: (context: object) => Promise<unknown> };
type Certificate = { assessmentId: string; apprenticeId: string; deadpanScore: number; straightFacePoints: number; laughterPoints: number };

let jack: string;
beforeEach(() => void (jack = crypto.randomUUID()));

/** Runs the real function on one certificate. */
const record = (data: Certificate, ts: number) =>
  (recordProgress as unknown as Handler).fn({
    event: { data, ts },
    step: { run: (_: string, work: () => unknown) => work() },
    attempt: 0,
    maxAttempts: 4,
  });

const certificate = (assessmentId: string, straightFacePoints: number, laughterPoints: number): Certificate => ({
  assessmentId,
  apprenticeId: jack,
  deadpanScore: (straightFacePoints + laughterPoints) / 100,
  straightFacePoints,
  laughterPoints,
});

describe("save-progress", () => {
  it("adds the certificate's marks to the apprentice's history, and says so", async () => {
    const id = crypto.randomUUID();
    await record(certificate(id, 63, 30), 1000);
    expect(await getHistory(jack, "a later one")).toEqual([{ overall: 93, straightFace: 63, laughter: 30 }]);
    expect((await getFile(id)).listeners).toEqual({ "record-progress": { status: "saved" } });
  });

  it("changes nothing when it runs twice for one assessment, even after a newer one", async () => {
    await record(certificate("first", 40, 20), 1000);
    await record(certificate("second", 60, 30), 2000);
    const once = await getHistory(jack, "a later one");
    await record(certificate("first", 40, 20), 3000);
    expect(await getHistory(jack, "a later one")).toEqual(once);
    expect(once.map(({ overall }) => overall)).toEqual([60, 90]);
  });
});

describe("an apprentice's history", () => {
  const marks = (overall: number) => ({ overall, straightFace: overall, laughter: 0 });

  it("is what came before this assessment, oldest first, whatever order it was saved in", async () => {
    await saveToHistory(jack, "b", 2000, marks(20));
    await saveToHistory(jack, "a", 1000, marks(10));
    await saveToHistory(jack, "c", 3000, marks(30));
    expect(await getHistory(jack, "c")).toEqual([marks(10), marks(20)]);
    expect(await getHistory(jack, "b")).toEqual([marks(10)]);
    expect(await getHistory(jack, "a")).toEqual([]);
  });

  it("is never anyone else's", async () => {
    await saveToHistory(crypto.randomUUID(), "theirs", 1000, marks(99));
    expect(await getHistory(jack, "mine")).toEqual([]);
  });

  it("is given to the page by assessment, without saying whose it is", async () => {
    const id = crypto.randomUUID();
    await saveAssessment(id, { apprenticeId: jack });
    await saveToHistory(jack, "a", 1000, marks(10));
    const response = await GET(new Request("http://guild"), { params: Promise.resolve({ id }) });
    expect(await response.json()).toEqual({ earlier: [marks(10)] });
  });

  it("isn't given out for an assessment nobody has heard of", async () => {
    const response = await GET(new Request("http://guild"), { params: Promise.resolve({ id: crypto.randomUUID() }) });
    expect(response.status).toBe(404);
  });
});

describe("in Redis", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("keeps the first entry for each assessment, and 30 days from the last write", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.test");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token");
    const sent: unknown[][] = [];
    vi.stubGlobal("fetch", async (_url: string, { body }: { body: string }) => {
      const commands = JSON.parse(body) as unknown[][];
      sent.push(...commands);
      return Response.json(commands.map(() => ({ result: 1 })));
    });
    vi.resetModules();
    const { saveToHistory: save } = await import("@/lib/store");
    await save("jack", "a", 1000, { overall: 93, straightFace: 63, laughter: 30 });

    const month = 30 * 24 * 60 * 60;
    expect(sent.map(([command, ...args]) => [String(command).toLowerCase(), ...args])).toEqual([
      ["hsetnx", "progress-marks:jack", "a", '{"overall":93,"straightFace":63,"laughter":30}'],
      ["zadd", "progress:jack", "nx", 1000, "a"],
      ["expire", "progress-marks:jack", month],
      ["expire", "progress:jack", month],
    ]);
  });
});

describe("progressStatus", () => {
  const issued = { assessment: { assessmentId: "a", status: "issued" as const }, listeners: {} };

  it("follows the listener from certificate to saved", () => {
    expect(progressStatus({ assessment: null, listeners: {} })).toBeNull();
    expect(progressStatus(issued)?.status).toBe("running");
    expect(progressStatus({ ...issued, listeners: { "record-progress": { status: "retrying" } } })?.status).toBe("retrying");
    expect(progressStatus({ ...issued, listeners: { "record-progress": { status: "saved" } } })?.status).toBe("saved");
  });
});
