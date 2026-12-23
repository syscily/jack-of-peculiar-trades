import { mouthOpening } from "./mouth";
import type { Take } from "./senses";
import { SMILE_THRESHOLD, steady } from "./smile";
import type { Reading, Timeline } from "./types";

/** A little over a second, so nothing falls between two reports. */
const WINDOW_MS = 1200;
/** Far more than a take has. */
const MOST_READINGS = 20;

/** How the latest second went, for the timeline. Laughs are on the same 0 to 1 scale as the live meter. */
export function latestReading({ frames, smileTimeline }: Take, elapsedMs: number, takeMs: number): Reading {
  const perFrame = frames.length > 0 ? elapsedMs / frames.length : 1;
  const loudest = Math.max(-100, ...frames.slice(-Math.ceil(WINDOW_MS / perFrame)).map((frame) => frame.rmsDb));

  // Until the take is over, the newest smile has no neighbor to steady it, so it waits for the next report.
  const steadied = steady(smileTimeline).slice(0, elapsedMs < takeMs ? -1 : undefined);
  const smiles = steadied.filter(({ atMs }) => atMs >= elapsedMs - WINDOW_MS);
  const smiledAtMs = smiles.find(({ smile }) => smile >= SMILE_THRESHOLD)?.atMs;
  const mouth = mouthOpening(smileTimeline.filter(({ atMs }) => atMs >= elapsedMs - WINDOW_MS));
  return {
    elapsedMs,
    laugh: round(Math.min(1, Math.max(0, (loudest + 60) / 50))),
    ...(smiles.length > 0 && { smile: round(Math.max(...smiles.map(({ smile }) => smile))) }),
    ...(mouth !== null && { mouth: mouth / 100 }),
    ...(smiledAtMs !== undefined && { smiledAtMs }),
  };
}

/** Adds one run's batch of readings, which may arrive late, out of order or twice. */
export function addToTimeline(timeline: Timeline | undefined, runId: string, batch: Reading[]): Timeline {
  if (timeline?.savedRuns?.includes(runId)) return timeline;
  const byTime = new Map((timeline?.readings ?? []).map((reading) => [reading.elapsedMs, reading]));
  for (const reading of batch) {
    if (!byTime.has(reading.elapsedMs)) byTime.set(reading.elapsedMs, reading);
  }
  return {
    readings: [...byTime.values()].sort((a, b) => a.elapsedMs - b.elapsedMs).slice(0, MOST_READINGS),
    received: (timeline?.received ?? 0) + batch.length,
    writes: (timeline?.writes ?? 0) + 1,
    savedRuns: [...(timeline?.savedRuns ?? []), runId],
  };
}

/** The first moment that counted as a smile, or null if there wasn't one. */
export function firstSmileAt(readings: Reading[]): number | null {
  const moments = readings.flatMap(({ smiledAtMs }) => smiledAtMs ?? []);
  return moments.length > 0 ? Math.min(...moments) : null;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
