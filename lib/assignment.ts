import { mouthOpening } from "./mouth";
import { biggestSmile, SMILE_THRESHOLD } from "./smile";
import type { Evidence, Laugh, Smile } from "./types";

export type Trait = "loudness" | "length" | "mouth";

/** Homework after Trial 1: change one thing about the laugh. */
export type Assignment = { trait: Trait; before: number; target: number };

/** How Trial 2 went. A hit reaches the target with a straight face; anything else is a miss. */
export type Attempt = { after: number; reached: boolean; smiledAtMs: number | null; hit: boolean };

type Ruler = {
  typical: number;
  /** The lowest and highest targets worth setting. */
  min: number;
  max: number;
  /** How big a change to ask for. */
  step: number;
  toScale: (value: number) => number;
  fromScale: (place: number) => number;
};

/** Decibels, seconds and percentages can't be compared, so each trait gets a scale where 1 is a big difference. */
const RULERS: Record<Trait, Ruler> = {
  // 10 dB sounds twice as loud, which is a lot to ask, so a step is 6. Quieter than -45 may not be heard at all, and a
  // microphone can't tell much apart above -10. Our own test laughs were nearer -41, but one microphone isn't everyone's.
  loudness: { typical: -36, min: -45, max: -10, step: 0.6, toScale: (db) => db / 10, fromScale: (s) => s * 10 },
  // Twice as long, within a five-second take.
  length: { typical: 1500, min: 300, max: 5000, step: 1, toScale: Math.log2, fromScale: (s) => 2 ** s },
  // 20 points wider or more closed is plain to see. In our tests, a mouth 60% open could be mistaken for a smile, so
  // nobody is asked for more than 45.
  mouth: { typical: 20, min: 5, max: 45, step: 1, toScale: (percent) => percent / 20, fromScale: (s) => s * 20 },
};

/** Until December 23, 2026, sessions may have been asked for a pitch, which can't be graded any more. */
export function isMeasurable({ trait }: { trait: string }): boolean {
  return Object.hasOwn(RULERS, trait);
}

/** Finds the most extreme thing about a laugh, and asks for one step the other way. */
export function chooseAssignment({ loudDb, durationMs }: Laugh, mouth: number | null): Assignment {
  const measured: Record<Trait, number | null> = { loudness: loudDb, length: durationMs, mouth };
  const choices = (Object.keys(RULERS) as Trait[]).flatMap((trait) => {
    const before = measured[trait];
    if (before === null) return [];
    const { typical, min, max, step, toScale, fromScale } = RULERS[trait];
    const lean = toScale(before) - toScale(typical);
    const target = Math.round(fromScale(toScale(before) + (lean < 0 ? step : -step)));
    return target >= min && target <= max ? [{ extreme: Math.abs(lean), assignment: { trait, before, target } }] : [];
  });
  // Never empty: a laugh always has a length, and there's always room to change it.
  return choices.reduce((most, next) => (next.extreme > most.extreme ? next : most)).assignment;
}

/** Grades Trial 2 against the assignment. */
export function gradeAttempt({ trait, before, target }: Assignment, laugh: Laugh, smile: Smile): Attempt {
  const after = valueOf(trait, { laugh, smile }) ?? before;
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

/** What changed since Trial 1, such as "6 dB louder". */
export function changeSince({ trait, before }: Assignment, after: number): string {
  if (rounded(trait, after) === rounded(trait, before)) return "no change";
  return `${distance(trait, before, after)} ${COMPARATIVES[trait][after > before ? "up" : "down"]}`;
}

/** Partial credit: did Trial 2 go at least half a step the right way? Smiling doesn't matter, and nor does the target. */
export function movedToward({ trait, before, target }: Assignment, after: number): boolean {
  const { step, toScale } = RULERS[trait];
  const moved = (toScale(after) - toScale(before)) * Math.sign(target - before);
  return moved >= step / 2 - 1e-9; // half a step exactly counts, whatever the rounding
}

export function valueOf(trait: Trait, { laugh, smile }: Evidence): number | null {
  if (trait === "mouth") return mouthOpening(smile.smileTimeline);
  return trait === "loudness" ? laugh.loudDb : laugh.durationMs;
}

const COMPARATIVES = {
  loudness: { up: "louder", down: "quieter" },
  length: { up: "longer", down: "shorter" },
  mouth: { up: "wider", down: "more closed" },
} as const;

export type Direction = "louder" | "quieter" | "longer" | "shorter" | "wider" | "more closed";

/** "quieter", "longer" and so on. */
export function directionOf({ trait, before, target }: Assignment): Direction {
  return COMPARATIVES[trait][target > before ? "up" : "down"];
}

/** A trait's value in its own units, such as "2.4 s". */
export function inUnits(trait: Trait, value: number): string {
  if (trait === "length") return `${rounded(trait, value).toFixed(1)} s`;
  if (trait === "mouth") return `${rounded(trait, value)}%`;
  return `${rounded(trait, value)} dB`.replace("-", "−");
}

/** How far apart two values are, in words. Percentages differ by points: from 20% to 40% is 20 points, not 20%. */
function distance(trait: Trait, a: number, b: number): string {
  const apart = Math.abs(rounded(trait, a) - rounded(trait, b));
  if (trait === "mouth") return `${apart} ${apart === 1 ? "point" : "points"}`;
  return trait === "length" ? `${apart.toFixed(1)} s` : `${apart} dB`;
}

/** To a tenth of a second, a whole decibel or a whole percent. */
function rounded(trait: Trait, value: number): number {
  return trait === "length" ? Math.round(value / 100) / 10 : Math.round(value);
}

function capitalize(text: string): string {
  return text[0].toUpperCase() + text.slice(1);
}
