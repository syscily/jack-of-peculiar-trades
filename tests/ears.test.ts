import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Lamps } from "@/components/BootPanel";
import { NoEars } from "@/components/NoEars";
import { UnderTheHood } from "@/components/UnderTheHood";
import { INSTRUMENTS } from "@/lib/boot";
import { UNVERIFIED } from "@/lib/laughter";

const createFromModelPath = vi.fn();
vi.mock("@mediapipe/tasks-audio", () => ({
  AudioClassifier: { createFromModelPath },
  FilesetResolver: { forAudioTasks: async () => ({}) },
}));

const recording = new Blob(["ha"], { type: "audio/mp4" });
const music = [{ classifications: [{ categories: [{ categoryName: "Music", score: 0.9 }] }] }];
let warnings: string[];
let ears: typeof import("@/lib/ears");

beforeEach(async () => {
  vi.resetModules();
  createFromModelPath.mockReset();
  warnings = [];
  vi.spyOn(console, "warn").mockImplementation((line) => void warnings.push(line));
  vi.stubGlobal(
    "OfflineAudioContext",
    class {
      decodeAudioData = async () => ({ duration: 5, getChannelData: () => new Float32Array(1) });
    },
  );
  ears = await import("@/lib/ears");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("when the ear model can't be used", () => {
  it("gives the reason it didn't load, and lets the trial go on", async () => {
    createFromModelPath.mockRejectedValue(new TypeError("not a constructor"));
    await expect(ears.loadSoundModel()).rejects.toThrow("not a constructor");
    expect(warnings).toEqual(["Ear model: it didn't load (TypeError: not a constructor)."]);
    expect(await ears.listenForLaughter(recording)).toEqual(UNVERIFIED);
    expect(warnings.at(-1)).toContain("UNVERIFIED");
    expect(warnings.at(-1)).toContain("audio/mp4");
  });

  it("says whether loading or classifying was too slow", async () => {
    vi.useFakeTimers();
    createFromModelPath.mockReturnValue(new Promise(() => {}));
    const hearing = ears.listenForLaughter(recording);
    ears.warnIfStillLoading();
    expect(warnings.at(-1)).toContain("still loading");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await hearing).toEqual(UNVERIFIED);
    expect(warnings.at(-1)).toContain("loading took more than 10 s");
  });

  it("says so if there was nothing to listen to", async () => {
    expect(await ears.listenForLaughter(null)).toEqual(UNVERIFIED);
    expect(warnings.at(-1)).toContain("no recording");
    createFromModelPath.mockResolvedValue({ classify: () => [] });
    expect(await ears.listenForLaughter(recording)).toEqual(UNVERIFIED);
    expect(warnings.at(-1)).toContain("nothing to classify");
  });
});

it("still recognizes music, without a warning", async () => {
  createFromModelPath.mockResolvedValue({ classify: () => music });
  expect(await ears.listenForLaughter(recording)).toEqual({ laughConfidence: 0, heardInstead: "Music" });
  ears.warnIfStillLoading();
  expect(warnings).toEqual([]);
});

it("uses an engine that Safari can load, and the same one as package.json", () => {
  const version = JSON.parse(readFileSync("package.json", "utf8")).dependencies["@mediapipe/tasks-audio"];
  expect(readFileSync("lib/ears.ts", "utf8")).toContain(`tasks-audio@${version}/wasm`);
  const engine = readFileSync("node_modules/@mediapipe/tasks-audio/wasm/audio_wasm_internal.js", "utf8");
  expect(engine).not.toContain("WebAssembly.Suspending");
});

describe("what the page says", () => {
  const LABEL = "EAR MODEL: UNAVAILABLE";
  const lamps = (state: "ready" | "unavailable", lit = [...INSTRUMENTS]) =>
    renderToStaticMarkup(createElement(Lamps, { lit, ears: state }));

  it("gives the ear model's lamp a state of its own", () => {
    expect(lamps("unavailable").match(/class="lamp unavailable"/g)).toHaveLength(1);
    expect(lamps("unavailable").match(/class="lamp lit"/g)).toHaveLength(5);
    expect(lamps("unavailable")).toContain(LABEL);
    expect(lamps("unavailable", INSTRUMENTS.slice(0, 4))).not.toContain("EAR MODEL: OK");
    expect(lamps("unavailable", ["power"])).not.toContain(LABEL); // not its turn yet
    expect(lamps("ready").match(/class="lamp lit"/g)).toHaveLength(6);
    expect(lamps("ready")).not.toContain(LABEL);
  });

  it("explains it under the camera", () => {
    const html = renderToStaticMarkup(createElement(NoEars));
    expect(html).toContain(LABEL);
    expect(html).toContain("Sound check unavailable on this device. The Lab is judging by loudness alone.");
  });

  it("gives a way to fail fast that works there", () => {
    const log = (isDeaf: boolean) => renderToStaticMarkup(createElement(UnderTheHood, { progress: null, isDeaf }));
    expect(log(true)).toContain("Stay silent instead of laughing. On this device the Lab can’t recognize music, so it rejects by loudness instead.");
    expect(log(true)).not.toContain("Play music");
    expect(log(false)).toContain("Play music instead of laughing.");
  });
});
