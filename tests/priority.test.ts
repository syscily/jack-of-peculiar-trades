import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { seatApprentice } from "@/inngest/functions/seat-apprentice";
import { ADVICE, ADVICE_MS, adviceAt, pickAdvice } from "@/lib/advice";
import { readPractice, rememberTake } from "@/lib/practice";
import { priorityStatus } from "@/lib/progress";

const now = Date.parse("2026-12-23T12:00:00Z");
const NEW = { smiledLastTime: false, midPractice: false };

it("holds someone for exactly as long as the advice lasts", () => {
  expect(seatApprentice.opts.priority).toEqual({
    run: `event.data.smiledLastTime ? -${ADVICE_MS / 1000} : (event.data.midPractice ? 60 : 0)`,
  });
});

describe("advice", () => {
  it("picks three different lines", () => {
    for (const random of [() => 0, () => 0.999, Math.random]) {
      const lines = pickAdvice(random);
      expect(new Set(lines).size).toBe(3);
      expect(ADVICE).toEqual(expect.arrayContaining(lines));
    }
  });

  it("opens each line differently, and never mentions the panel", () => {
    const openings = ADVICE.map((line) => line.split(" ").slice(0, 3).join(" "));
    expect(new Set(openings).size).toBe(12);
    for (const line of ADVICE) expect(line).not.toMatch(/panel/i);
  });

  it("reveals a line every three seconds, then holds at 0", () => {
    const at = (ms: number) => adviceAt(["a", "b", "c"], ms);
    expect(at(0)).toEqual({ shown: ["a"], secondsLeft: 10 });
    expect(at(3_100)).toEqual({ shown: ["a", "b"], secondsLeft: 7 });
    expect(at(6_100)).toEqual({ shown: ["a", "b", "c"], secondsLeft: 4 });
    expect(at(14_000)).toEqual({ shown: ["a", "b", "c"], secondsLeft: 0 });
  });
});

describe("priorityStatus", () => {
  const open = { assessmentId: "a", status: "waiting" as const };

  it("says held while there's advice and no run yet, then opened", () => {
    expect(priorityStatus(undefined, ["a"])).toEqual({ status: "held", about: "Priority −10: absurd advice." });
    expect(priorityStatus({ ...open, advice: ["a"] }, null)?.status).toBe("opened");
  });

  it("covers everyone else", () => {
    expect(priorityStatus(undefined, null)).toBeNull();
    expect(priorityStatus({ ...open, midPractice: true }, null)?.about).toBe("Priority +60: mid-practice.");
    expect(priorityStatus(open, null)?.about).toBe("Priority 0.");
  });
});

describe("remembering the last take", () => {
  let saved: Map<string, string>;
  beforeEach(() => {
    saved = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => void saved.set(key, value),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("treats someone new as new", () => {
    expect(readPractice(now)).toEqual(NEW);
  });

  it("remembers a smile for good, and practice for two minutes", () => {
    rememberTake("a:1", true, now);
    expect(readPractice(now + 119_000)).toEqual({ smiledLastTime: true, midPractice: true });
    expect(readPractice(now + 121_000)).toEqual({ smiledLastTime: true, midPractice: false });
  });

  it("goes by the latest take, and a refresh doesn't restart the clock", () => {
    rememberTake("a:1", true, now);
    rememberTake("a:1", true, now + 100_000);
    expect(readPractice(now + 130_000).midPractice).toBe(false);
    rememberTake("a:2", false, now + 100_000);
    expect(readPractice(now + 130_000)).toEqual({ smiledLastTime: false, midPractice: true });
  });

  it.each(["not json", "null", "7", "{}", '{"take":"a","smiled":"yes","finishedAt":1}'])("ignores nonsense: %s", (value) => {
    saved.set("jack.lastTake", value);
    expect(readPractice(now)).toEqual(NEW);
  });

  it("carries on when storage is blocked", () => {
    const blocked = () => {
      throw new Error("denied");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    expect(() => rememberTake("a:1", true, now)).not.toThrow();
    expect(readPractice(now)).toEqual(NEW);
  });
});
