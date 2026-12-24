import { staticSchema } from "inngest";
import { createScorer } from "inngest/experimental";
import { type Assignment, gradeAttempt, movedToward } from "@/lib/assignment";
import { between, type Finding, nothingArrived, scoredTrial2, trial2Arrived } from "@/lib/instrument-log";
import { noteInLog } from "@/lib/note-in-log";
import { showStep } from "@/lib/show-step";
import { saveAssessment, saveStepStatus } from "@/lib/store";
import { inngest } from "../client";
import { ONE_CLERK } from "../concurrency";
import { assignmentAttempted } from "../events";

/** Agent evals, part 3: grade-laugh defers this scorer, which waits for Trial 2 and credits the Technician's note. */
export const scoreTake2 = createScorer(
  inngest,
  {
    id: "score-take-2",
    schema: staticSchema<{ assessmentId: string; assignment: Assignment }>(),
    concurrency: ONE_CLERK,
  },
  async ({ event, step, runId: ownRunId, parents, attempt: attemptNumber, maxAttempts }) => {
    const { assessmentId, assignment } = event.data;
    const tries = { attempt: attemptNumber, maxAttempts, runId: ownRunId };
    const note = (stepId: string, finding: Finding) => noteInLog(assessmentId, { ...tries, stepId }, finding);

    // Credits Trial 1's run, and the kind of tip it was given.
    const { runId, experiment } = parents[0];
    const writeScores = (scores: Record<string, boolean>) =>
      step.run("write-scores", async () => {
        for (const [name, value] of Object.entries(scores)) {
          if (experiment) await inngest.score.experiment({ name, value, experiment, runId });
        }
        if (experiment) await note("write-scores", scoredTrial2(scores));
      });

    // The page offers Trial 2 only once it sees this: an event sent before the wait starts is missed.
    const waitingSince = await step.run("open-assignment", async () => {
      await saveStepStatus(assessmentId, "wait-for-attempt", "waiting");
      return Date.now();
    });

    const attempt = await step.waitForEvent("wait-for-attempt", {
      event: assignmentAttempted,
      if: `async.data.assessmentId == '${assessmentId}'`,
      timeout: process.env.ATTEMPT_TIMEOUT ?? "2m",
    });

    // No Trial 2 means we don't know if the tip worked, so the other scores stay empty rather than false.
    if (!attempt) {
      await step.run("note-absence", async () => {
        await note("note-absence", nothingArrived("Trial 2", between(waitingSince, Date.now())));
        await saveStepStatus(assessmentId, "wait-for-attempt", "timed out");
      });
      await writeScores({ "took-take-2": false });
      return null;
    }

    const { after, reached, smiledAtMs, hit } = await step.run("grade-attempt", async () => {
      await note("grade-attempt", trial2Arrived(between(waitingSince, attempt.ts)));
      await saveStepStatus(assessmentId, "wait-for-attempt", "completed");
      return showStep(assessmentId, "grade-attempt", tries, async () => {
        const result = gradeAttempt(assignment, attempt.data.laugh, attempt.data.smile);
        await saveAssessment(assessmentId, { attempt: result });
        return result;
      });
    });

    await writeScores({
      "took-take-2": true,
      "reached-target": reached,
      "kept-straight-face": smiledAtMs === null,
      "hit-target": hit,
      "moved-toward-target": movedToward(assignment, after),
    });
    return null;
  },
);
