import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/assessments/[id]/line/route";
import { POST } from "@/app/api/assessments/route";
import { IntakeDisplay } from "@/components/IntakeDisplay";
import { UnderTheHood } from "@/components/UnderTheHood";
import { combineAccess } from "@/components/use-device-access";
import { inngest } from "@/inngest/client";
import { LANE_RULE, seatApprentice } from "@/inngest/functions/seat-apprentice";
import { watchLine } from "@/lib/guild-api";
import { intake, oneClerk } from "@/lib/instrument-log";
import { DECOYS, decoysAhead, laneOf, LIMITS } from "@/lib/rush";
import * as store from "@/lib/store";

type Started = { data: { assessmentId: string; apprenticeId: string; lane?: string; isDecoy?: boolean } };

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
  it("sends the decoys first, then the real trainee", async () => {
    const { status, sent } = await start({ rush: true });
    expect(status).toBe(202);
    const [decoys, real] = sent as [Started[], Started];
    expect(decoys).toHaveLength(DECOYS);
    expect(decoys.every(({ data }) => data.isDecoy)).toBe(true);
    expect(real.data).not.toHaveProperty("isDecoy");
    // The same trainee starting twice cancels the first, so each needs its own.
    expect(new Set([...decoys, real].map(({ data }) => data.apprenticeId)).size).toBe(DECOYS + 1);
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

describe("in the line", () => {
  const lane = laneOf("a");
  /** Runs the real seat-apprentice, and returns the steps it ran and the events it sent. */
  const seat = async (data: object) => {
    const steps: string[] = [];
    const sent: { data: object }[] = [];
    const step = {
      run: (id: string, work: () => unknown) => (steps.push(id), work()),
      sendEvent: async (_: string, event: { data: object }) => void sent.push(event),
    };
    const event = { ts: 1000, data: { assessmentId: "a", apprenticeId: "b", ...data } };
    await (seatApprentice as unknown as { fn: (context: object) => Promise<unknown> }).fn({ event, step });
    return { steps, sent };
  };
  const decoy = (assessmentId: string) => seat({ assessmentId, lane, isDecoy: true });

  it("a decoy is counted and leaves: no case, and nothing else stored", async () => {
    expect(await decoy("d1")).toEqual({ steps: ["count-decoy"], sent: [] });
    expect([...(memory.__guildMemory?.keys() ?? [])]).toEqual([`${lane}:admitted`]);
  });

  it("counts a decoy once, however often its step runs, and each rush on its own", async () => {
    for (const id of ["d1", "d2", "d1", "d1"]) await decoy(id);
    expect(await store.countAdmitted(lane)).toBe(2);
    expect(await store.countAdmitted(laneOf("b"))).toBe(0);
    const response = await GET(new Request("http://lab"), { params: Promise.resolve({ id: "a" }) });
    expect(await response.json()).toEqual({ admitted: 2 });
  });

  it("the trainee takes the count along at the moment they're let in", async () => {
    await decoy("d1");
    const { sent } = await seat({ lane });
    await decoy("d2");
    expect(sent[0].data).toMatchObject({ startedAt: 1000, decoysAdmitted: 1 });
  });

  it("the trainee gets in even if the count can't be read", async () => {
    vi.spyOn(store, "countAdmitted").mockRejectedValue(new Error("Redis is down"));
    const { sent } = await seat({ lane });
    expect(sent).toHaveLength(1);
    expect(sent[0].data).not.toHaveProperty("decoysAdmitted");
  });

  it("an ordinary session has no extra steps", async () => {
    expect((await seat({})).steps).toEqual([]);
  });

  it("works out who is still ahead", () => {
    expect([0, 25, 28, 29, 30].map(decoysAhead)).toEqual([29, 4, 1, 0, 0]);
  });
});

describe("watching the line", () => {
  it("counts twice a second, survives a lost count, and stops when told", async () => {
    vi.useFakeTimers();
    let admitted = 25;
    const fetch = vi.fn(async () => {
      if (admitted === 26) return (admitted++, Promise.reject(new Error("offline")));
      return Response.json({ admitted: admitted++ });
    });
    vi.stubGlobal("fetch", fetch);
    const seen: number[] = [];
    const stop = watchLine("a", (count) => seen.push(count));
    await vi.advanceTimersByTimeAsync(1100);
    expect(seen).toEqual([25, 27]);
    stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(seen).toEqual([25, 27]);
    vi.unstubAllGlobals();
  });

  it("shows the place in line, then how it went", () => {
    const show = (props: Parameters<typeof IntakeDisplay>[0]) =>
      renderToStaticMarkup(createElement(IntakeDisplay, props)).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    expect(show({ admitted: null, isIn: false })).toBe("DECOYS AHEAD – YOUR STATUS WAITING Counting the line…");
    expect(show({ admitted: 26, isIn: false })).toBe("DECOYS AHEAD 3 YOUR STATUS WAITING 26 of 29 admitted");
    expect(show({ admitted: 29, isIn: true, outcome: "Done." })).toBe("DECOYS AHEAD 0 YOUR STATUS ADMITTED Done.");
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
  const lines = (arrival: object, ms: number) =>
    intake({ smiledLastTime: false, midPractice: false, ...arrival }, ms).map(({ line, measured, rule }) => `${line} MEASURED ${measured} RULE ${rule}`);
  const lane = laneOf("a");

  it("gives the measured count and wait", () => {
    expect(lines({ lane, decoysAdmitted: 29 }, 14_400)).toEqual(["Admitted after 29 decoys. MEASURED 14.4 s in line RULE about 20 trainees a minute"]);
    expect(lines({ lane }, 14_400)).toEqual(["Admitted after a wait in line. MEASURED 14.4 s in line RULE about 20 trainees a minute"]);
  });

  it("never credits priority for a low count, since the decoys have the same", () => {
    const [priority, throttle] = lines({ lane, decoysAdmitted: 27, midPractice: true }, 8_200);
    expect(throttle).toBe(
      "Admitted after 27 of 29 decoys. The order isn’t guaranteed. MEASURED 8.2 s in line RULE about 20 trainees a minute",
    );
    expect(priority).toContain(
      "You’re mid-session, so you rank ahead of newcomers. Your decoys have the same rank, so you waited your turn. MEASURED",
    );
    expect(lines({ lane, smiledLastTime: true }, 18_200)[0]).toContain("calibration period before your session started. Your decoys had the same priority.");
    expect(lines({ lane, decoysAdmitted: 25 }, 900).join()).not.toMatch(/cut|priority/);
  });

  it("puts priority in plain words", () => {
    expect(lines({ midPractice: true }, 300)).toEqual([
      "You’re mid-session, so you’d be seen ahead of newcomers if there were a line. There wasn’t. MEASURED started after 0.3 s RULE active sessions: seen first",
    ]);
    expect(lines({ midPractice: true }, 2_400)[0]).toContain("if there were a line. MEASURED started after 2.4 s");
    expect(lines({ midPractice: true }, 3_400)[0]).toContain("if there were a line. You waited, but the Lab can’t tell why. MEASURED started after 3.4 s");
    expect(lines({ smiledLastTime: true }, 10_200)).toEqual([
      "You smiled last time, so the Lab held a 10-second calibration period before your session started. MEASURED started after 10.2 s RULE smiled last time: 10 s calibration",
    ]);
  });

  it("offers the button only when a new session can start", () => {
    const show = (props: object) => renderToStaticMarkup(createElement(UnderTheHood, { progress: null, ...props }));
    expect(show({ onRush: () => {} })).toContain("Send a rush");
    expect(show({})).not.toContain("Send a rush");
    expect(show({ onRush: () => {}, refusal: "One rush per hour." })).toContain("One rush per hour.");

    // Without a camera there's no session to send a rush ahead of.
    const helper = "Needs your camera and microphone first.";
    expect(show({ onRush: () => {} })).not.toContain(helper);
    expect(show({ onRush: () => {}, devices: "needed" })).toContain(helper);
    expect(show({ onRush: () => {}, devices: "needed" })).not.toContain("disabled");
    expect(show({ onRush: () => {}, devices: "denied" })).toContain(helper);
    expect(show({ onRush: () => {}, devices: "denied" })).toContain("disabled");
    expect(combineAccess(["granted", "granted"])).toBe("granted");
    expect(combineAccess(["granted", "prompt"])).toBe("prompt");
    expect(combineAccess(["prompt", "denied"])).toBe("denied");

    // Between the trials there's no button, so the page says when there will be.
    const later = "You can send a rush once Trial 2 is over.";
    const graded = { assessment: { status: "issued" }, steps: {}, attempts: {}, listeners: {}, log: [{ at: "2026-12-23T12:00:00.000Z", ...oneClerk() }] };
    expect(show({ progress: graded })).toContain(later);
    expect(show({ progress: graded, onRush: () => {} })).not.toContain(later);
    expect(show({})).not.toContain(later);
  });
});
