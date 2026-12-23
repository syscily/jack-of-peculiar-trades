import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Rejection } from "@/components/Rejection";
import { SpecimenPanels, Specimens } from "@/components/Specimens";
import { isAtRest, mayRecord, type Phase } from "@/lib/phase";
import { type Clip, ENDING, OPENING, playComparison, type Scene, SPECIMENS, STAGE } from "@/lib/specimens";
import { explainDismissal, whyUngradeable } from "@/lib/ungradeable";

const TRIAL_PHASES: Phase[] = ["opening", "advised", "in line", "countdown", "laughing", "reviewing", "submitting", "submitted"];

describe("when the specimens are offered", () => {
  it.each(TRIAL_PHASES)("not in a trial that is: %s", (phase) => {
    expect(isAtRest(phase, false)).toBe(false);
  });

  it("not while a new trial starts, though the last one's results are in", () => {
    for (const phase of TRIAL_PHASES.slice(0, 6)) expect(isAtRest(phase, true)).toBe(false);
  });

  it("before a trial, and once its results are in", () => {
    expect(isAtRest("idle", false)).toBe(true);
    expect(isAtRest("submitted", true)).toBe(true);
  });
});

it("doesn't let a trial start while the pop-out is open", () => {
  expect(mayRecord(true, true)).toBe(false);
  expect(mayRecord(false, true)).toBe(true);
});

describe("the comparison", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const LAUGH = "/reference-specimen-r1.mp3";
  const SPEECH = "/reference-specimen-r3.mp3";
  /** The laugh lasts 4 seconds, and the speech 3.5. */
  const clipOf = (play: () => Promise<void> = async () => {}) => {
    const played: string[] = [];
    const clip = {
      src: `https://lab.example${LAUGH}`, // browsers give the whole address
      play: vi.fn(() => {
        played.push(clip.src.replace("https://lab.example", ""));
        return play();
      }),
      pause: vi.fn(),
      get duration(): number {
        return clip.src.endsWith(SPEECH) ? 3.5 : 4;
      },
      currentTime: 0,
      volume: 1,
    } satisfies Clip;
    return Object.assign(clip, { played });
  };
  const begin = (clip: Clip) => {
    const scenes: Scene[] = [];
    const stop = playComparison(clip, (scene) => scenes.push(scene));
    return { stop, scenes, now: () => scenes.at(-1) };
  };

  it("shows R-1, R-3 and R-2 in turn, each for as long as its recording really lasts", async () => {
    const clip = clipOf();
    const { now } = begin(clip);
    const { waiting, readings, stamped } = STAGE;
    await vi.advanceTimersByTimeAsync(0);
    expect(clip.volume).toBe(0.6);
    expect(now()).toEqual({ turn: "r1", stages: { r1: readings, r3: waiting, r2: waiting }, isAudible: true, status: "Playing the reference laugh." });
    await vi.advanceTimersByTimeAsync(3999);
    expect(now()).toMatchObject({ turn: "r1", stages: { r1: stamped } });
    await vi.advanceTimersByTimeAsync(1);
    expect(now()).toMatchObject({ turn: "r3", stages: { r1: stamped, r3: readings, r2: waiting }, status: "Playing: “I AM LAUGHING RIGHT NOW.”" });
    await vi.advanceTimersByTimeAsync(3499);
    expect(now()).toMatchObject({ turn: "r3", stages: { r3: stamped } });
    await vi.advanceTimersByTimeAsync(1);
    expect(now()).toMatchObject({ turn: "r2", stages: { r1: stamped, r3: stamped, r2: readings }, status: "The reference laugh again. Corners level." });
    await vi.advanceTimersByTimeAsync(4000);
    expect(now()).toEqual(ENDING);
    expect(clip.played).toEqual([LAUGH, SPEECH, LAUGH]);
  });

  it("goes from the start again when it's restarted partway", async () => {
    const clip = clipOf();
    const first = begin(clip);
    await vi.advanceTimersByTimeAsync(5000);
    first.stop();
    const { now } = begin(clip);
    await vi.advanceTimersByTimeAsync(0);
    expect(now()).toMatchObject({ turn: "r1", stages: { r3: STAGE.waiting } });
    expect(clip.played).toEqual([LAUGH, SPEECH, LAUGH]);
  });

  it.each([
    ["is blocked", async () => Promise.reject(new Error("NotAllowedError")), 0],
    ["never starts", () => new Promise<void>(() => {}), 4000],
  ])("goes on in silence, 3 seconds each, if the audio %s", async (_name, play, lateMs) => {
    const { now } = begin(clipOf(play));
    for (const turn of SPECIMENS) {
      await vi.advanceTimersByTimeAsync(lateMs + 2999);
      expect(now()).toMatchObject({ turn, stages: { [turn]: STAGE.stamped }, isAudible: false });
      await vi.advanceTimersByTimeAsync(1);
    }
    expect(now()).toEqual(ENDING);
  });

  it.each([0, 1000, 5000, 9000])("stops the sound and every timer when it's closed, %i ms in", async (ms) => {
    const clip = clipOf();
    const { stop, scenes } = begin(clip);
    await vi.advanceTimersByTimeAsync(ms);
    clip.pause.mockClear();
    clip.currentTime = 1;
    stop();
    expect(clip.pause).toHaveBeenCalled();
    expect(clip.currentTime).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    const [shown, played] = [scenes.length, clip.play.mock.calls.length];
    await vi.advanceTimersByTimeAsync(20_000);
    expect(scenes).toHaveLength(shown);
    expect(clip.play).toHaveBeenCalledTimes(played);
  });

  it("stays stopped if the clip only starts after it's closed", async () => {
    let started = () => {};
    const clip = clipOf(() => new Promise<void>((resolve) => (started = resolve)));
    const { stop, scenes } = begin(clip);
    stop();
    clip.pause.mockClear();
    started();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(clip.pause).toHaveBeenCalled();
    expect(scenes).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("the panels", () => {
  const show = (scene: Scene, isStill: boolean) => renderToStaticMarkup(createElement(SpecimenPanels, { scene, isStill }));

  it("start with nothing read", () => {
    const html = show(OPENING, false);
    expect(html).not.toMatch(/SMILE DETECTED|SPEECH DETECTED|FACE HELD|Rejected|Accepted|callout shown/);
    expect(html.match(/0\.00/g)).toHaveLength(6);
  });

  it.each(SPECIMENS)("dim all but %s when it's its turn", (turn) => {
    const dimmed = [...show({ ...ENDING, turn }, false).matchAll(/specimen (r\d) dim/g)].map(([, name]) => name);
    expect(dimmed).toEqual(SPECIMENS.filter((name) => name !== turn));
    expect(show(ENDING, false)).not.toContain("dim");
  });

  it("are already as they end up for someone who prefers less motion, whatever is playing", () => {
    const html = show(OPENING, true);
    expect(html).toBe(show(ENDING, false));
    for (const words of ["0.94", "0.03", "0.05", "0.06", "SMILE DETECTED AT 0.4 s", "FACE HELD · 5.0 s", "Accepted"]) expect(html).toContain(words);
    expect(html.match(/Rejected/g)).toHaveLength(2);
    expect(show({ ...OPENING, turn: "r1", isAudible: true }, true)).toBe(html);
  });

  it("stamp a cross on the two that fail, and a check on the one that passes", () => {
    const stamps = [...show(ENDING, false).matchAll(/specimen-stamp (\w+)".*?<path d="([^"]+)".*?<\/svg>(\w+)/g)].map(([, ...stamp]) => stamp);
    const cross = "M5 5 L19 19 M19 5 L5 19";
    expect(stamps).toEqual([["rejected", cross, "Rejected"], ["rejected", cross, "Rejected"], ["accepted", "M4 13 L10 19 L20 6", "Accepted"]]);
  });

  it("reject R-3 for what the Lab really says about speech", () => {
    const smileTimeline = Array.from({ length: 50 }, (_, i) => ({ atMs: i * 100, smile: 0.05 }));
    const laugh = { durationMs: 3000, loudDb: -15, peakDb: -3, pitchHz: 200, laughConfidence: 0, heardInstead: "Speech" };
    const reason = explainDismissal(whyUngradeable({ laugh, smile: { maxSmile: 0.05, smileTimeline } }) ?? "");
    expect(reason).toBe("Sample rejected: contaminated with speech.");
    expect(renderToStaticMarkup(createElement(Rejection, { reason, isNew: false }))).toContain("contaminated with speech · Not retried");
    expect(show(ENDING, false)).toContain("SPEECH DETECTED · NOT RETRIED");
  });
});

it("says what the specimens are for, before and after", () => {
  vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
  const html = renderToStaticMarkup(createElement(Specimens, { onClose: () => {} }));
  vi.unstubAllGlobals();
  expect(html).toContain("Three specimens. Two ways to fail, one way to pass.");
  expect(html).toContain("Each specimen plays its own recording.");
  expect(ENDING.status).toBe("Laugh like you mean it. Look like you don’t.");
});
