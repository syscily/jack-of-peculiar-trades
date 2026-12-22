export type SmileReading = { atMs: number; smile: number };

/** From here up (on a scale of 0 to 1), the panel calls it a smile. */
export const SMILE_THRESHOLD = 0.4;

/** The biggest smile and when it happened. Uses the middle of each three readings, so one odd frame can't convict. */
export function biggestSmile(timeline: SmileReading[]): SmileReading {
  let biggest: SmileReading = { atMs: 0, smile: 0 };
  timeline.forEach(({ atMs, smile }, i) => {
    const before = timeline[i - 1]?.smile ?? smile;
    const after = timeline[i + 1]?.smile ?? smile;
    const steady = [before, smile, after].sort((a, b) => a - b)[1];
    if (steady > biggest.smile) biggest = { atMs, smile: steady };
  });
  return biggest;
}

/** The longest stretch with no face in view, counting the start and end of the take. */
export function longestAbsence(timeline: SmileReading[], takeMs: number): number {
  const times = [0, ...timeline.map((reading) => reading.atMs), takeMs];
  return Math.max(...times.slice(1).map((time, i) => time - times[i]));
}
