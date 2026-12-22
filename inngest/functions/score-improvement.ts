import { staticSchema } from "inngest";
import { createScorer } from "inngest/experimental";
import { type Assignment, gradeAttempt } from "@/lib/assignment";
import { showStep } from "@/lib/show-step";
import { saveAssessment, saveImprovement, saveStepStatus } from "@/lib/store";
import { inngest } from "../client";
import { assignmentAttempted } from "../events";

/** Agent evals, part 3: grade-laugh defers this scorer, which waits for take 2 and credits the coaching strategy. */
export const scoreImprovement = createScorer(
  inngest,
  { id: "score-improvement", schema: staticSchema<{ assessmentId: string; assignment: Assignment }>() },
  async ({ event, step, parents }) => {
    const { assessmentId, assignment } = event.data;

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

    const { moved, straightFace, improvement } = await step.run("grade-attempt", async () => {
      await saveStepStatus(assessmentId, "wait-for-attempt", "completed");
      return showStep(assessmentId, "grade-attempt", async () => {
        const result = gradeAttempt(assignment, attempt.data.laugh, attempt.data.smile);
        await saveImprovement(assignment.strategy, assessmentId, result.improvement);
        await saveAssessment(assessmentId, { attempt: result });
        return result;
      });
    });

    // A scorer returns one score. These two explain it, so they are credited to take 1's run by hand.
    const { runId, experiment } = parents[0];
    await step.run("score-the-parts", async () => {
      if (!experiment) return;
      await inngest.score.experiment({ name: "take-2-moved-as-assigned", value: moved, experiment, runId });
      await inngest.score.experiment({ name: "take-2-straight-face", value: straightFace, experiment, runId });
    });

    return { name: "improvement", value: improvement };
  },
);
