import { NonRetriableError } from "inngest";
import { recovered, stumbled } from "./instrument-log";
import { noteInLog } from "./note-in-log";
import { saveStepStatus } from "./store";
import type { StepStatus, Tries } from "./types";

/** Does a step's work, and keeps its status in the file. The Instrument log hears about any stumbles. */
export async function showStep<T>(assessmentId: string, stepId: string, tries: Tries, work: () => Promise<T>): Promise<T> {
  const attempts = tries.attempt + 1;
  await saveStepStatus(assessmentId, stepId, "running", attempts);
  try {
    const result = await work();
    if (tries.attempt > 0) await noteInLog(assessmentId, { ...tries, stepId }, recovered(stepId, tries.attempt));
    await saveStepStatus(assessmentId, stepId, "completed", attempts);
    return result;
  } catch (error) {
    const next = whatHappensNext(error, tries);
    if (next !== "failed fast") await noteInLog(assessmentId, { ...tries, stepId }, stumbled(stepId, tries.attempt));
    await saveStepStatus(assessmentId, stepId, next, attempts);
    throw error;
  }
}

function whatHappensNext(error: unknown, { attempt, maxAttempts = 4 }: Tries): StepStatus {
  if (error instanceof NonRetriableError) return "failed fast";
  return attempt + 1 < maxAttempts ? "retrying" : "failed";
}
