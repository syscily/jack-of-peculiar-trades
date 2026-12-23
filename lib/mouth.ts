import type { SmileReading } from "./smile";

/** How open the mouth was on average, from 0 to 100, while a face was in view. Null for sessions from before it was read. */
export function mouthOpening(timeline: SmileReading[]): number | null {
  const amounts = timeline.flatMap(({ mouth }) => mouth ?? []);
  if (amounts.length === 0) return null;
  return Math.round((amounts.reduce((sum, amount) => sum + amount, 0) / amounts.length) * 100);
}
