import { NonRetriableError } from "inngest";
import { failedFast } from "@/lib/instrument-log";
import { noteInLog } from "@/lib/note-in-log";
import { explainDismissal, whyAttemptUngradeable } from "@/lib/ungradeable";
import { faultIn } from "@/lib/validate";
import { inngest } from "../client";
import { attemptRejected } from "../events";

/**
 * Fail fast, for Trial 2. The page has already been told, so this checks the sample again, writes down why, and stops.
 * It's a run of its own because score-take-2 has to go on waiting: Trial 2 may be repeated.
 */
export const rejectAttempt = inngest.createFunction(
  { id: "reject-attempt", triggers: [attemptRejected] },
  async ({ event, step, runId, attempt }) => {
    const { assessmentId, trait, ...sent } = event.data;
    await step.run("check-attempt", async () => {
      const reason = whyAttemptUngradeable(sent, trait);
      if (!reason) return;
      const finding = failedFast(explainDismissal(reason), attempt, "reject-attempt · check-attempt");
      await noteInLog(assessmentId, { runId, stepId: "check-attempt", attempt }, finding);
      throw new NonRetriableError(reason, { cause: faultIn(sent) });
    });
  },
);
