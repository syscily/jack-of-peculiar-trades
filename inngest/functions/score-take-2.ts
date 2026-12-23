import { staticSchema } from "inngest";
import { createScorer } from "inngest/experimental";
import { type Assignment, gradeAttempt } from "@/lib/assignment";
import { showStep } from "@/lib/show-step";
import { saveAssessment, saveStepStatus } from "@/lib/store";
import { inngest } from "../client";
import { assignmentAttempted } from "../events";

/** Agent evals, part 3: grade-laugh defers this scorer, which waits for take 2 and credits the coaching strategy. */
export const scoreTake2 = createScorer(
  inngest,
  {
    id: "score-take-2",
    schema: staticSchema<{ assessmentId: string; assignment: Assignment }>(),
    concurrency: { scope: "env", key: "event.data.assessmentId", limit: 1 },
  },
  async ({ event, step, attempt: attemptNumber, maxAttempts }) => {
    const { assessmentId, assignment } = event.data;
    const tries = { attempt: attemptNumber, maxAttempts };

    // The page offers take 2 only once it sees this: an event sent before the wait starts is missed.
    await step.run("open-assignment", () => saveStepStatus(assessmentId, "wait-for-attempt", "waiting"));

    const attempt = await step.waitForEvent("wait-for-attempt", {
      event: assignmentAttempted,
      if: `async.data.assessmentId == '${assessmentId}'`,
      timeout: process.env.ATTEMPT_TIMEOUT ?? "2m",
    });

    // No take 2 means we don't know if the coaching worked, so write no score rather than a zero.
    if (!attempt) {
      await step.run("note-absence", () => saveStepStatus(assessmentId, "wait-for-attempt", "timed out"));
      return null;
    }

    const { hit } = await step.run("grade-attempt", async () => {
      await saveStepStatus(assessmentId, "wait-for-attempt", "completed");
      return showStep(assessmentId, "grade-attempt", tries, async () => {
        const result = gradeAttempt(assignment, attempt.data.laugh, attempt.data.smile);
        await saveAssessment(assessmentId, { attempt: result });
        return result;
      });
    });

    // Inngest credits this to take 1's run, and to the coaching strategy it was given.
    return { name: "hit-target", value: hit };
  },
);
