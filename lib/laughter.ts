/** One sound YAMNet thinks it heard, and how sure it is, from 0 to 1. */
export type Heard = { categoryName: string; score: number };

/** YAMNet's own names for laughing. */
const LAUGHTER = ["Laughter", "Baby laughter", "Giggle", "Snicker", "Belly laugh", "Chuckle, chortle"];

/** Names for the room rather than for a sound, such as "Inside, small room". */
const BACKDROP = /^(Silence|Inside|Outside)/;

/**
 * At least this sure, or it wasn't a laugh. It looks low, but YAMNet is shy about laughs, above all quiet and
 * straight-faced ones, which can score 0.04. In tests, music and speech never scored above 0.004.
 */
export const LAUGH_THRESHOLD = 0.02;

export type Hearing = { laughConfidence: number | null; heardInstead: string | null };

/** Used when the sound couldn't be classified. The panel then goes by loudness alone. */
export const UNVERIFIED: Hearing = { laughConfidence: null, heardInstead: null };

/** Judges a take from what was heard in each second of it: the most laugh-like second counts. */
export function judgeSound(seconds: Heard[][]): Hearing {
  if (seconds.length === 0) return UNVERIFIED;
  const laughter = seconds.map((heard) =>
    heard.filter((sound) => LAUGHTER.includes(sound.categoryName)).reduce((sum, sound) => sum + sound.score, 0),
  );

  const others = new Map<string, number>();
  for (const { categoryName, score } of seconds.flat()) {
    if (LAUGHTER.includes(categoryName) || BACKDROP.test(categoryName)) continue;
    others.set(categoryName, (others.get(categoryName) ?? 0) + score);
  }
  const [strongest] = [...others].sort((a, b) => b[1] - a[1]);

  return {
    laughConfidence: Math.round(Math.min(1, Math.max(...laughter)) * 100) / 100,
    heardInstead: strongest?.[0] ?? null,
  };
}

export function isLaughter({ laughConfidence }: Hearing): boolean {
  return laughConfidence !== null && laughConfidence >= LAUGH_THRESHOLD;
}

/** YAMNet mistakes some real laughs for speech, so those are graded, for fewer marks, rather than dismissed. */
export function mightBeLaughter(hearing: Hearing): boolean {
  return isLaughter(hearing) || hearing.laughConfidence === null || hearing.heardInstead === "Speech";
}
