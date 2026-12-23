import { NonRetriableError } from "inngest";
import { saveStepStatus } from "./store";
import type { StepStatus, Tries } from "./types";

/** Does a step's work, and reports its progress to the "Under the hood" panel. */
export async function showStep<T>(assessmentId: string, stepId: string, tries: Tries, work: () => Promise<T>): Promise<T> {
  const attempts = tries.attempt + 1;
  await saveStepStatus(assessmentId, stepId, "running", attempts);
  try {
    const result = await work();
    await saveStepStatus(assessmentId, stepId, "completed", attempts);
    return result;
  } catch (error) {
    await saveStepStatus(assessmentId, stepId, whatHappensNext(error, tries), attempts);
    throw error;
  }
}

function whatHappensNext(error: unknown, { attempt, maxAttempts = 4 }: Tries): StepStatus {
  if (error instanceof NonRetriableError) return "failed fast";
  return attempt + 1 < maxAttempts ? "retrying" : "failed";
}
