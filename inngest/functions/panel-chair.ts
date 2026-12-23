import { invoke, staticSchema } from "inngest";
import { marksFor } from "@/lib/report-card";
import { deadpanScore } from "@/lib/scoring";
import { showStep } from "@/lib/show-step";
import { getFile, getHistory } from "@/lib/store";
import { writeVerdict } from "@/lib/verdict";
import { inngest } from "../client";
import { ONE_CLERK } from "../concurrency";

type Performance = { assessmentId: string; laughCertainty: number; maxSmile: number };

/** For local use: makes the chair fail every time, so you can watch grade-laugh carry on without it. */
const isFlaky = process.env.NODE_ENV !== "production" && process.env.FLAKY_CHAIR === "1";

/**
 * The chair is its own function with its own retries, so a slow or failing verdict never re-runs the grading, and it
 * can be swapped for another writer without touching grade-laugh.
 */
export const panelChair = inngest.createFunction(
  {
    id: "panel-chair",
    triggers: [invoke(staticSchema<Performance>())],
    concurrency: ONE_CLERK,
    retries: 2,
  },
  async ({ event, step, attempt, maxAttempts }) => {
    const { assessmentId, laughCertainty, maxSmile } = event.data;
    const tries = { attempt, maxAttempts };
    return step.run("write-verdict", () =>
      showStep(assessmentId, "write-verdict", tries, async () => {
        if (isFlaky) throw new Error("The chair fell over (FLAKY_CHAIR=1).");
        // The rest is on file already: when they smiled, and how they did before.
        const { assessment } = await getFile(assessmentId);
        return writeVerdict({
          laughCertainty,
          maxSmile,
          maxSmileAtMs: assessment?.maxSmileAtMs ?? 0,
          marks: marksFor({ maxSmile, laughCertainty, deadpanScore: deadpanScore(laughCertainty, maxSmile) }),
          earlier: assessment?.apprenticeId ? await getHistory(assessment.apprenticeId, assessmentId) : [],
        });
      }),
    );
  },
);
