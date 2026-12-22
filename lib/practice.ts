const KEY = "jack.lastTake";
/** Someone who finished this recently is in the middle of practicing. */
const PRACTICE_MS = 2 * 60 * 1000;

type LastTake = { take: string; smiled: boolean; finishedAt: number };

/** What seat-apprentice's priority goes by. */
export type Practice = { smiledLastTime: boolean; midPractice: boolean };

/** Remembers how a take went, in this browser. Seeing the same take again, after a refresh, doesn't restart the clock. */
export function rememberTake(take: string, smiled: boolean, now = Date.now()): void {
  if (readLastTake()?.take === take) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ take, smiled, finishedAt: now } satisfies LastTake));
  } catch {
    // Storage is full or blocked. They'll be treated as new, which is fine.
  }
}

export function readPractice(now = Date.now()): Practice {
  const last = readLastTake();
  if (!last) return { smiledLastTime: false, midPractice: false };
  const sinceMs = now - last.finishedAt;
  return { smiledLastTime: last.smiled, midPractice: sinceMs >= 0 && sinceMs <= PRACTICE_MS };
}

function readLastTake(): LastTake | null {
  try {
    const last = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const isValid = typeof last?.take === "string" && typeof last.smiled === "boolean" && typeof last.finishedAt === "number";
    return isValid ? last : null;
  } catch {
    return null;
  }
}
