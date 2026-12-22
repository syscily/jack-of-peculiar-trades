import { biggestSmile, SMILE_THRESHOLD } from "./smile";
import type { Laugh, Smile } from "./types";

export type Strategy = "opposite" | "more";
export type Trait = "loudness" | "length" | "pitch";

/** Homework after take 1: change one thing about the laugh. */
export type Assignment = { strategy: Strategy; trait: Trait; before: number; target: number };

/** How take 2 went. Improvement is the share of the way to the target, from 0 to 1. */
export type Attempt = { after: number; moved: boolean; straightFace: boolean; improvement: number };

type Ruler = { typical: number; min: number; max: number; toSteps: (value: number) => number; fromSteps: (steps: number) => number };

/** Decibels, seconds and hertz can't be compared, so each trait is measured in steps: one step is one clear change. */
const RULERS: Record<Trait, Ruler> = {
  // 10 dB sounds about twice as loud. No limits, so there is always at least one trait to assign.
  loudness: { typical: -30, min: -Infinity, max: Infinity, toSteps: (db) => db / 10, fromSteps: (s) => s * 10 },
  // Twice as long, within a five-second take.
  length: { typical: 2500, min: 500, max: 5000, toSteps: Math.log2, fromSteps: (s) => 2 ** s },
  // Half as high again, within what a voice can do.
  pitch: { typical: 300, min: 120, max: 800, toSteps: (hz) => Math.log(hz) / Math.log(1.5), fromSteps: (s) => 1.5 ** s },
};

/** Less than this share of the way to the target could be chance. */
const SMALLEST_MOVE = 0.1;
/** Room a trait needs in both directions, in steps, so neither strategy gets an impossible assignment. */
const ELBOW_ROOM = 0.25;

/** Finds the most extreme thing about a laugh, and asks for the opposite, or for even more of it. */
export function chooseAssignment(strategy: Strategy, laugh: Laugh): Assignment {
  const [mostExtreme] = (Object.keys(RULERS) as Trait[])
    .flatMap((trait) => {
      const before = valueOf(trait, laugh);
      const { typical, min, max, toSteps } = RULERS[trait];
      if (before === null) return [];
      const room = Math.min(toSteps(before) - toSteps(min), toSteps(max) - toSteps(before));
      return room >= ELBOW_ROOM ? [{ trait, before, lean: toSteps(before) - toSteps(typical) }] : [];
    })
    .sort((a, b) => Math.abs(b.lean) - Math.abs(a.lean));

  const { trait, before, lean } = mostExtreme;
  const { min, max, toSteps, fromSteps } = RULERS[trait];
  const outward = lean >= 0 ? 1 : -1;
  const step = strategy === "more" ? outward : -outward;
  const target = Math.round(Math.min(max, Math.max(min, fromSteps(toSteps(before) + step))));
  return { strategy, trait, before, target };
}

/** Grades take 2 against the assignment. A smile means no improvement, however well the rest went. */
export function gradeAttempt({ trait, before, target }: Assignment, laugh: Laugh, smile: Smile): Attempt {
  const after = valueOf(trait, laugh) ?? before;
  const { toSteps } = RULERS[trait];
  const progress = (toSteps(after) - toSteps(before)) / (toSteps(target) - toSteps(before));
  const moved = progress >= SMALLEST_MOVE;
  const straightFace = biggestSmile(smile.smileTimeline).smile < SMILE_THRESHOLD;
  const improvement = moved && straightFace ? Math.round(Math.min(1, progress) * 100) / 100 : 0;
  return { after, moved, straightFace, improvement };
}

export function valueOf(trait: Trait, laugh: Laugh): number | null {
  return { loudness: laugh.avgDb, length: laugh.durationMs, pitch: laugh.pitchHz }[trait];
}

const COMPARATIVES: Record<Trait, { up: string; down: string }> = {
  loudness: { up: "louder", down: "quieter" },
  length: { up: "longer", down: "shorter" },
  pitch: { up: "higher", down: "lower" },
};

/** "quieter", "longer" and so on. */
export function directionOf({ trait, before, target }: Assignment): string {
  return COMPARATIVES[trait][target > before ? "up" : "down"];
}

/** A trait's value in its own units, such as "2.4 s". */
export function inUnits(trait: Trait, value: number): string {
  if (trait === "length") return `${(value / 1000).toFixed(1)} s`;
  return `${Math.round(value)} ${trait === "loudness" ? "dB" : "Hz"}`.replace("-", "−");
}
