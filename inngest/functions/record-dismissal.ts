import { saveAssessment } from "@/lib/store";
import { inngest } from "../client";
import { ONE_CLERK } from "../concurrency";
import { assessmentDismissed } from "../events";

/** Writes down why no certificate was issued. grade-laugh's onFailure can't: it runs outside the clerk's line. */
export const recordDismissal = inngest.createFunction(
  { id: "record-dismissal", triggers: [assessmentDismissed], concurrency: ONE_CLERK },
  async ({ event, step }) => {
    const { assessmentId, reason } = event.data;
    await step.run("dismiss-assessment", () => saveAssessment(assessmentId, { status: "dismissed", dismissal: reason }));
  },
);
