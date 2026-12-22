import { saveListenerReport } from "./store";
import type { Listener } from "./types";

type Tries = { attempt: number; maxAttempts?: number };

/** Does a listener's work. If it stumbles, notes that for this listener only: the other one never hears about it. */
export async function reportListener<T>(listener: Listener, assessmentId: string, tries: Tries, work: () => Promise<T>): Promise<T> {
  const { attempt, maxAttempts = 4 } = tries;
  try {
    // Attempts count from 0, so any other number means the last one stumbled.
    if (attempt > 0) await saveListenerReport(listener, assessmentId, { status: "recovered" });
    return await work();
  } catch (error) {
    await saveListenerReport(listener, assessmentId, { status: attempt + 1 < maxAttempts ? "retrying" : "failed" });
    throw error;
  }
}
