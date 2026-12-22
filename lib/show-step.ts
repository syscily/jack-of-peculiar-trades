import { saveStepStatus } from "./store";

/** Does a step's work, and reports its progress to the "Under the hood" panel. */
export async function showStep<T>(assessmentId: string, stepId: string, work: () => Promise<T>): Promise<T> {
  await saveStepStatus(assessmentId, stepId, "running");
  try {
    const result = await work();
    await saveStepStatus(assessmentId, stepId, "completed");
    return result;
  } catch (error) {
    await saveStepStatus(assessmentId, stepId, "failed");
    throw error;
  }
}
