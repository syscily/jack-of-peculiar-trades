import { compare } from "./report-card";
import { type Situation, situationOf } from "./situation";
import type { Marks } from "./types";

/** Stands in for the verdict when the chair fails or takes too long. */
export const CHAIR_UNAVAILABLE = "The Review Board was unavailable. The marks stand.";

/** What the Board may observe. <t> is when the biggest smile was measured, in seconds. */
export const OBSERVATIONS: Record<Situation, string[]> = {
  "held, strong laugh": [
    "Laughter detected on an unmoved face. Joy not detected. The Review Board has no further notes, which it finds irritating.",
    "Laughter confirmed. The corners of the mouth did not participate. The Board approves of their restraint.",
    "The Board looked for joy and found only paperwork. Well done.",
    "Five seconds of laughter, and nothing to show for it on the face. Exemplary.",
  ],
  "held, weak laugh": [
    "Composure: excellent. Laughter: technically present.",
    "The face held. The laugh appeared in a supporting role.",
    "Straight face confirmed. The laughter was quieter than the Board would like. The Board does not like much.",
  ],
  smiled: [
    "A smile was detected at <t> s. The Board has noted it, without judgment, in permanent ink.",
    "The corners of the mouth rose at <t> s. The Board asks them to reconsider.",
    "A smile occurred. These things happen. They are also recorded.",
  ],
};

type Trial = {
  laughCertainty: number;
  maxSmile: number;
  maxSmileAtMs: number;
  marks: Marks;
  /** The same trainee's marks before this session, oldest first. Never anyone else's. */
  earlier: Marks[];
};

/** The Board's note on Trial 1. It goes round the pool by session number, so the next one differs and a retry doesn't. */
export function writeVerdict({ laughCertainty, maxSmile, maxSmileAtMs, marks, earlier }: Trial): string {
  const pool = OBSERVATIONS[situationOf({ maxSmile, laughCertainty })];
  const observation = pool[earlier.length % pool.length].replace("<t>", (maxSmileAtMs / 1000).toFixed(1));
  return [observation, progressLine(marks, earlier)].filter(Boolean).join(" ");
}

/** Nothing on a first session, or when the score is the same. */
export function progressLine(marks: Marks, earlier: Marks[]): string | null {
  const last = earlier.at(-1);
  if (!last) return null;
  if (compare(marks, earlier)?.isBest) return "A personal best. The Board marks the occasion by not reacting.";
  const change = marks.overall - last.overall;
  const points = `${Math.abs(change)} point${Math.abs(change) === 1 ? "" : "s"}`;
  if (change > 0) return `Up ${points} since your last session. The Board noticed, and will not make a fuss about it.`;
  return change < 0 ? `Down ${points}. The Board assumes the instruments were having a day.` : null;
}
