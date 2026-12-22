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

/** Readings further apart than this mean the face was out of view in between. */
const LONGEST_BLINK_MS = 750;

/** How much of the take had a face in view. */
export function faceTime(timeline: SmileReading[]): number {
  return timeline.slice(1).reduce((total, { atMs }, i) => {
    const gap = atMs - timeline[i].atMs;
    return gap > 0 && gap <= LONGEST_BLINK_MS ? total + gap : total;
  }, 0);
}
