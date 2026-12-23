/** What has to be ready before a trial, in the order the lamps light. Each is something the page really waits for. */
export const INSTRUMENTS = ["power", "camera", "face model", "ear model", "first look", "ready"] as const;

export type Instrument = (typeof INSTRUMENTS)[number];

export const BOOT_LINES: Record<Instrument, string> = {
  power: "INITIALIZING DEADPAN DETECTION…",
  camera: "CAMERA: OK",
  "face model": "FACE MODEL: OK",
  "ear model": "EAR MODEL: OK",
  "first look": "FIRST READING: TAKEN",
  ready: "READY. DO NOT ENJOY YOURSELF.",
};

/** The ear model can fail, and the trial goes on without it. The page says so. */
export type Ears = "loading" | "ready" | "unavailable";
export const EARS_UNAVAILABLE = "EAR MODEL: UNAVAILABLE";
export const BY_LOUDNESS_ALONE = "Sound check unavailable on this device. The Lab is judging by loudness alone.";

/** Which lamps may be lit. They go in order, except that a trial doesn't wait for the ear model, so neither do they. */
export function litLamps(done: Instrument[]): Instrument[] {
  const isReady = done.includes("ready");
  const holdUp = INSTRUMENTS.findIndex((name) => !done.includes(name) && !(isReady && name === "ear model"));
  return INSTRUMENTS.slice(0, holdUp === -1 ? undefined : holdUp).filter((name) => done.includes(name));
}
