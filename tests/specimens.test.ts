import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SpecimenPanels } from "@/components/Specimens";
import { isAtRest, mayRecord, type Phase } from "@/lib/phase";
import { type Clip, ENDING, OPENING, playComparison, type Scene, STAGE } from "@/lib/specimens";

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

  const clipOf = (play: () => Promise<void> = async () => {}, duration = 4) =>
    ({ play: vi.fn(play), pause: vi.fn(), duration, currentTime: 0, volume: 1 }) satisfies Clip;
  const begin = (clip: Clip) => {
    const scenes: Scene[] = [];
    const stop = playComparison(clip, (scene) => scenes.push(scene));
    return { stop, scenes, now: () => scenes.at(-1) };
  };

  it("plays the clip once for each hyena, for as long as it really lasts", async () => {
    const clip = clipOf();
    const { now } = begin(clip);
    await vi.advanceTimersByTimeAsync(0);
    expect(clip.volume).toBe(0.6);
    expect(now()).toMatchObject({ turn: "before", before: STAGE.readings, after: STAGE.waiting, isAudible: true, status: "Playing reference audio: hyena." });
    await vi.advanceTimersByTimeAsync(3999);
    expect(now()).toMatchObject({ turn: "before", before: STAGE.stamped });
    expect(clip.play).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(clip.play).toHaveBeenCalledTimes(2);
    expect(now()).toMatchObject({ turn: "after", before: STAGE.stamped, after: STAGE.readings, status: "Same hyena, same laugh. Face level." });
    await vi.advanceTimersByTimeAsync(4000);
    expect(now()).toEqual(ENDING);
  });

  it.each([
    ["is blocked", async () => Promise.reject(new Error("NotAllowedError")), 0],
    ["never starts", () => new Promise<void>(() => {}), 4000],
  ])("goes on in silence, 3 seconds a half, if the clip %s", async (_name, play, lateMs) => {
    const { now } = begin(clipOf(play));
    await vi.advanceTimersByTimeAsync(lateMs + 2999);
    expect(now()).toMatchObject({ turn: "before", before: STAGE.stamped, isAudible: false });
    await vi.advanceTimersByTimeAsync(1 + lateMs + 3000);
    expect(now()).toEqual(ENDING);
  });

  it.each([0, 1000, 5000])("stops the sound and every timer when it's closed, %i ms in", async (ms) => {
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
    expect(html).not.toMatch(/SMILE DETECTED|FACE HELD|Rejected|Accepted|corners shown/);
    expect(html.match(/0\.00/g)).toHaveLength(4);
  });

  it("dim the one whose turn it isn't", () => {
    expect(show({ ...ENDING, turn: "before", after: STAGE.waiting }, false)).toMatch(/specimen after dim/);
    expect(show({ ...ENDING, turn: "after" }, false)).toMatch(/specimen before dim/);
    expect(show(ENDING, false)).not.toContain("dim");
  });

  it("are already as they end up for someone who prefers less motion, whatever is playing", () => {
    const html = show(OPENING, true);
    expect(html).toBe(show(ENDING, false));
    for (const words of ["0.94", "0.06", "SMILE DETECTED AT 0.4 s", "FACE HELD · 5.0 s", "Rejected", "Accepted"]) expect(html).toContain(words);
    expect(show({ ...OPENING, turn: "before", isAudible: true }, true)).toBe(html);
  });
});
