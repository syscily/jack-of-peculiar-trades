import { recordStepEnd, recordStepStart } from "./store";

/**
 * Runs a step's work and writes it down in the ledger: one run per real
 * execution. A step Inngest has memoized never calls this again, so its count stays put.
 * `work` receives which run this is (1, 2, 3…).
 */
export async function tracked<T>(attemptId: string, stepId: string, work: (run: number) => Promise<T>): Promise<T> {
  const run = await recordStepStart(attemptId, stepId);
  try {
    const result = await work(run);
    await recordStepEnd(attemptId, stepId, "completed");
    return result;
  } catch (error) {
    await recordStepEnd(attemptId, stepId, "failed", error instanceof Error ? error.message : String(error));
    throw error;
  }
}
