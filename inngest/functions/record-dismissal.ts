import { getFile, saveAssessment } from "@/lib/store";
import { inngest } from "../client";
import { ONE_CLERK } from "../concurrency";
import { assessmentDismissed } from "../events";

/**
 * Writes down why no certificate was issued, if nobody has: check-evidence does so itself when it fails fast. This is
 * for the unexpected. grade-laugh's onFailure can't do it, because it runs outside the clerk's line.
 */
export const recordDismissal = inngest.createFunction(
  { id: "record-dismissal", triggers: [assessmentDismissed], concurrency: ONE_CLERK },
  async ({ event, step }) => {
    const { assessmentId, reason } = event.data;
    await step.run("dismiss-assessment", async () => {
      const { assessment } = await getFile(assessmentId);
      if (assessment?.status === "dismissed") return;
      await saveAssessment(assessmentId, { status: "dismissed", dismissal: reason });
    });
  },
);
