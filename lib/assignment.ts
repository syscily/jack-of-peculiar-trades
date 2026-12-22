import { biggestSmile, SMILE_THRESHOLD } from "./smile";
import type { Laugh, Smile } from "./types";

export type Strategy = "opposite" | "more";
export type Trait = "loudness" | "length" | "pitch";

/** Homework after take 1: change one thing about the laugh. */
export type Assignment = { strategy: Strategy; trait: Trait; before: number; target: number };

/** How take 2 went. A hit reaches the target with a straight face; anything else is a miss. */
export type Attempt = { after: number; reached: boolean; smiledAtMs: number | null; hit: boolean };

type Ruler = {
  typical: number;
  min: number;
  max: number;
  /** How big a change to ask for. */
  step: number;
  toScale: (value: number) => number;
  fromScale: (place: number) => number;
};

/** Decibels, seconds and hertz can't be compared, so each trait gets a scale where 1 is a big difference. */
const RULERS: Record<Trait, Ruler> = {
  // 10 dB sounds twice as loud, which is a lot to ask, so a step is 6. Quieter than -45 may not be heard at all, and a
  // microphone can't tell much apart above -10.
  loudness: { typical: -30, min: -45, max: -10, step: 0.6, toScale: (db) => db / 10, fromScale: (s) => s * 10 },
  // Twice as long, within a five-second take.
  length: { typical: 1500, min: 300, max: 5000, step: 1, toScale: Math.log2, fromScale: (s) => 2 ** s },
  // Half as high again, within what a voice can do.
  pitch: { typical: 300, min: 100, max: 900, step: 1, toScale: (hz) => Math.log(hz) / Math.log(1.5), fromScale: (s) => 1.5 ** s },
};

/**
 * Finds the most extreme thing about a laugh, and asks for the opposite, or for even more of it.
 * Only traits with a whole step of room both ways are considered, so either way is equally hard.
 */
export function chooseAssignment(strategy: Strategy, laugh: Laugh): Assignment {
  const [mostExtreme] = (Object.keys(RULERS) as Trait[])
    .flatMap((trait) => {
      const before = valueOf(trait, laugh);
      const { typical, min, max, step, toScale } = RULERS[trait];
      if (before === null) return [];
      const room = Math.min(toScale(before) - toScale(min), toScale(max) - toScale(before));
      return room >= step ? [{ trait, before, lean: toScale(before) - toScale(typical) }] : [];
    })
    .sort((a, b) => Math.abs(b.lean) - Math.abs(a.lean));

  // Nothing has room both ways? Then it's loudness, back towards ordinary, whatever the strategy.
  if (!mostExtreme) return { strategy, ...change("loudness", laugh.loudDb, laugh.loudDb < RULERS.loudness.typical ? 1 : -1) };

  const { trait, before, lean } = mostExtreme;
  const goesUp = (strategy === "more") === lean >= 0;
  return { strategy, ...change(trait, before, goesUp ? 1 : -1) };
}

/** One step up or down from where the trait was. */
function change(trait: Trait, before: number, direction: 1 | -1) {
  const { step, toScale, fromScale } = RULERS[trait];
  return { trait, before, target: Math.round(fromScale(toScale(before) + direction * step)) };
}

/** Grades take 2 against the assignment. */
export function gradeAttempt({ trait, before, target }: Assignment, laugh: Laugh, smile: Smile): Attempt {
  const after = valueOf(trait, laugh) ?? before;
  // Compared as shown on the page, so a take can't miss a target it appears to have reached.
  const [shown, goal] = [rounded(trait, after), rounded(trait, target)];
  const reached = target > before ? shown >= goal : shown <= goal;
  const biggest = biggestSmile(smile.smileTimeline);
  const smiledAtMs = biggest.smile >= SMILE_THRESHOLD ? biggest.atMs : null;
  return { after, reached, smiledAtMs, hit: reached && smiledAtMs === null };
}

/** Why it was a hit or a miss. The face rule comes first. */
export function explain({ trait, target }: Assignment, { after, reached, smiledAtMs }: Attempt): string {
  const missedBy = `missed by ${distance(trait, after, target)}`;
  if (smiledAtMs !== null) {
    const smiled = `you smiled at ${inUnits("length", smiledAtMs)}`;
    return reached ? `Target reached, but ${smiled}.` : `${capitalize(smiled)}, and ${missedBy}.`;
  }
  return reached ? "You reached the target with a straight face." : `${capitalize(missedBy)}.`;
}

/** What changed since take 1, such as "6 dB louder". */
export function changeSince({ trait, before }: Assignment, after: number): string {
  if (rounded(trait, after) === rounded(trait, before)) return "no change";
  return `${distance(trait, before, after)} ${COMPARATIVES[trait][after > before ? "up" : "down"]}`;
}

export function valueOf(trait: Trait, laugh: Laugh): number | null {
  return { loudness: laugh.loudDb, length: laugh.durationMs, pitch: laugh.pitchHz }[trait];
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
  if (trait === "length") return `${rounded(trait, value).toFixed(1)} s`;
  return `${rounded(trait, value)} ${trait === "loudness" ? "dB" : "Hz"}`.replace("-", "−");
}

/** How far apart two values are, in words. Pitch is in semitones, which is how it sounds. */
function distance(trait: Trait, a: number, b: number): string {
  if (trait === "pitch") {
    const semitones = Math.round(Math.abs(12 * Math.log2(a / b)));
    if (semitones === 0) return "less than a semitone";
    return `${semitones} ${semitones === 1 ? "semitone" : "semitones"}`;
  }
  const apart = Math.abs(rounded(trait, a) - rounded(trait, b));
  return trait === "length" ? `${apart.toFixed(1)} s` : `${apart} dB`;
}

/** To a tenth of a second, a whole decibel or a whole hertz. */
function rounded(trait: Trait, value: number): number {
  return trait === "length" ? Math.round(value / 100) / 10 : Math.round(value);
}

function capitalize(text: string): string {
  return text[0].toUpperCase() + text.slice(1);
}
