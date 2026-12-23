import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/assessments/route";
import { UnderTheHood } from "@/components/UnderTheHood";
import { inngest } from "@/inngest/client";
import { LANE_RULE, seatApprentice } from "@/inngest/functions/seat-apprentice";
import { frontDoor } from "@/lib/instrument-log";
import { LIMITS, TEST_SESSIONS } from "@/lib/rush";
import * as store from "@/lib/store";

type Started = { data: { assessmentId: string; apprenticeId: string; lane?: string; isTest?: boolean; testSessionsAhead?: number } };

const memory = globalThis as { __guildMemory?: Map<string, unknown> };
beforeEach(() => void (memory.__guildMemory = new Map()));
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Presses a start button, and returns the reply with every batch of events it sent. */
async function start(body: object) {
  vi.useFakeTimers();
  const send = vi.spyOn(inngest, "send").mockResolvedValue({ ids: [] });
  send.mockClear();
  const reply = POST(new Request("http://lab", { method: "POST", body: JSON.stringify({ apprenticeId: crypto.randomUUID(), ...body }) }));
  await vi.runAllTimersAsync();
  return { status: (await reply).status, sent: send.mock.calls.map(([events]) => events as unknown as Started | Started[]) };
}

describe("lanes", () => {
  it("are what the throttle goes by, with its limits as they were", () => {
    expect(LANE_RULE).toBe("has(event.data.lane) ? event.data.lane : 'public'");
    expect(seatApprentice.opts.throttle).toEqual({ limit: 20, period: "1m", burst: 5, key: LANE_RULE });
  });

  it("an ordinary session names none, so it waits in the public one", async () => {
    const { sent } = await start({});
    expect(sent).toHaveLength(1);
    expect((sent[0] as Started).data).not.toHaveProperty("lane");
  });

  it("every session in a rush is in that rush's own, and never the public one", async () => {
    const lanes = [];
    for (let i = 0; i < 2; i++) {
      const { sent } = await start({ rush: true });
      const used = new Set(sent.flat().map(({ data }) => data.lane));
      expect(used.size).toBe(1);
      lanes.push([...used][0]);
    }
    for (const lane of lanes) expect(lane).toMatch(/^rush-/);
    expect(lanes[0]).not.toBe(lanes[1]);
  });
});

describe("a rush", () => {
  it("sends the test sessions first, then the real one", async () => {
    const { status, sent } = await start({ rush: true });
    expect(status).toBe(202);
    const [tests, real] = sent as [Started[], Started];
    expect(tests).toHaveLength(TEST_SESSIONS);
    expect(tests.every(({ data }) => data.isTest)).toBe(true);
    expect(real.data).toMatchObject({ testSessionsAhead: TEST_SESSIONS });
    expect(real.data).not.toHaveProperty("isTest");
    // The same trainee starting twice cancels the first, so each needs its own.
    expect(new Set([...tests, real].map(({ data }) => data.apprenticeId)).size).toBe(TEST_SESSIONS + 1);
  });

  it.each([
    { smiledLastTime: false, midPractice: false },
    { smiledLastTime: false, midPractice: true },
    { smiledLastTime: true, midPractice: false },
  ])("gives everyone in it the same priority: %j", async (practice) => {
    const { sent } = await start({ rush: true, ...practice });
    for (const { data } of sent.flat()) expect(data).toMatchObject(practice);
  });

  it("can only be asked for by name", async () => {
    expect((await start({ rush: "yes" })).sent.flat()).toHaveLength(1);
  });
});

describe("a test session", () => {
  const seat = async (data: object) => {
    const step = { run: vi.fn(), sendEvent: vi.fn() };
    const event = { ts: 1000, data: { assessmentId: "a", apprenticeId: "b", ...data } };
    await (seatApprentice as unknown as { fn: (context: object) => Promise<unknown> }).fn({ event, step });
    return step;
  };

  it("leaves as soon as it's let in: no steps, no case, nothing stored", async () => {
    const step = await seat({ isTest: true });
    expect(step.run).not.toHaveBeenCalled();
    expect(step.sendEvent).not.toHaveBeenCalled();
    expect(memory.__guildMemory?.size).toBe(0);
  });

  it("isn't mistaken for a real one", async () => {
    expect((await seat({ testSessionsAhead: TEST_SESSIONS })).sendEvent).toHaveBeenCalledOnce();
  });
});

describe("the limits", () => {
  const now = Date.parse("2026-12-23T12:00:00Z");
  const someone = () => crypto.randomUUID();

  it("one per browser, until the hour is up", async () => {
    const jack = someone();
    expect(await store.claimRush(jack, now)).toBe("granted");
    expect(await store.claimRush(jack, now + 59 * 60_000)).toBe("already sent");
    expect(await store.claimRush(someone(), now)).toBe("granted");
    expect(await store.claimRush(jack, now + 61 * 60_000)).toBe("granted");
  });

  it("a few a minute for everyone, and being turned away doesn't use up yours", async () => {
    for (let i = 0; i < LIMITS.everyone.perMinute; i++) expect(await store.claimRush(someone(), now)).toBe("granted");
    const late = someone();
    expect(await store.claimRush(late, now)).toBe("too many");
    expect(await store.claimRush(late, now + 60_000)).toBe("granted");
  });

  it("and so many a day", async () => {
    const minute = (i: number) => now + i * 60_000;
    for (let i = 0; i < LIMITS.everyone.perDay; i++) expect(await store.claimRush(someone(), minute(i))).toBe("granted");
    expect(await store.claimRush(someone(), minute(40))).toBe("too many");
    expect(await store.claimRush(someone(), minute(24 * 60))).toBe("granted");
  });

  it("a refused rush sends nothing, and an ordinary session is still welcome", async () => {
    const apprenticeId = someone();
    expect((await start({ apprenticeId, rush: true })).status).toBe(202);
    expect(await start({ apprenticeId, rush: true })).toEqual({ status: 429, sent: [] });
    expect((await start({ apprenticeId })).status).toBe(202);
  });
});

describe("what the log says", () => {
  const lines = (practice: object, ms: number, ahead?: number) =>
    frontDoor({ smiledLastTime: false, midPractice: false, ...practice }, ms, ahead).map(({ line }) => line);

  it("gives the wait, and how many were sent ahead", () => {
    expect(lines({}, 14_300, 29)).toEqual(["Admitted after 14.3 s in line (measured). 29 test sessions were sent ahead of you."]);
  });

  it("puts priority in plain words", () => {
    expect(lines({ midPractice: true }, 300)).toEqual([
      "You’re in an active session, so you’d be seen up to 60 s ahead of newcomers in a line (configured). Your case opened after 0.3 s (measured).",
    ]);
    expect(lines({ smiledLastTime: true }, 10_200)).toEqual([
      "You smiled last time, so the Lab added a 10 s calibration period before your case opened (configured). Your case opened after 10.2 s (measured).",
    ]);
    expect(lines({ midPractice: true }, 14_300, 29)[0]).toContain("Your test sessions had the same priority.");
  });

  it("offers the button only when a new session can start", () => {
    const show = (props: object) => renderToStaticMarkup(createElement(UnderTheHood, { progress: null, ...props }));
    expect(show({ onRush: () => {} })).toContain("Send a rush");
    expect(show({})).not.toContain("Send a rush");
    expect(show({ onRush: () => {}, refusal: "One rush per hour." })).toContain("One rush per hour.");
  });
});
