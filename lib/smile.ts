export type SmileReading = { atMs: number; smile: number };

/** From here up (on a scale of 0 to 1), the panel calls it a smile. */
export const SMILE_THRESHOLD = 0.4;

/** Swaps each reading for the middle one of itself and its neighbors, so one odd frame can't convict. */
export function steady(timeline: SmileReading[]): SmileReading[] {
  return timeline.map(({ atMs, smile }, i) => {
    const before = timeline[i - 1]?.smile ?? smile;
    const after = timeline[i + 1]?.smile ?? smile;
    return { atMs, smile: [before, smile, after].sort((a, b) => a - b)[1] };
  });
}

/** The biggest smile and when it happened. */
export function biggestSmile(timeline: SmileReading[]): SmileReading {
  return steady(timeline).reduce((biggest, reading) => (reading.smile > biggest.smile ? reading : biggest), {
    atMs: 0,
    smile: 0,
  });
}

/** Readings further apart than this mean the face was out of view in between. */
const LONGEST_BLINK_MS = 750;

/** How much of the take had a face in view. */
export function faceTime(timeline: SmileReading[]): number {
  return timeWhere(timeline, () => true);
}

/** How much of the take was spent smiling. */
export function smileTime(timeline: SmileReading[]): number {
  return timeWhere(steady(timeline), ({ smile }) => smile >= SMILE_THRESHOLD);
}

/** Adds up the time from each matching reading to the next, leaving out gaps in the readings. */
function timeWhere(timeline: SmileReading[], matches: (reading: SmileReading) => boolean): number {
  return timeline.slice(1).reduce((total, { atMs }, i) => {
    const gap = atMs - timeline[i].atMs;
    return matches(timeline[i]) && gap > 0 && gap <= LONGEST_BLINK_MS ? total + gap : total;
  }, 0);
}
