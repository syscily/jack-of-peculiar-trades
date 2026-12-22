import { NonRetriableError } from "inngest";
import { deadpanScore, laughStrength, reasonToDismiss } from "@/lib/scoring";
import { showStep } from "@/lib/show-step";
import { saveAssessment, saveStepStatus } from "@/lib/store";
import { writeVerdict } from "@/lib/verdict";
import { inngest } from "../client";
import { assessmentStarted, certificateIssued, evidenceSubmitted } from "../events";

export const gradeLaugh = inngest.createFunction(
  {
    id: "grade-laugh",
    triggers: [assessmentStarted],
    // Runs once if grading fails for good, so the apprentice is told why.
    onFailure: async ({ event, error, step }) => {
      const { assessmentId } = event.data.event.data;
      await step.run("dismiss-assessment", () =>
        saveAssessment(assessmentId, { status: "dismissed", dismissal: error.message }),
      );
    },
  },
  async ({ event, step }) => {
    const { assessmentId, apprenticeId } = event.data;

    // Durable step: once this succeeds its result is saved, and retries skip past it.
    await step.run("open-assessment", () =>
      showStep(assessmentId, "open-assessment", async () => {
        await saveAssessment(assessmentId, { assessmentId, apprenticeId, status: "waiting" });
        await saveStepStatus(assessmentId, "wait-for-evidence", "waiting");
      }),
    );

    // Wait for event: the run pauses here, using no compute, until this apprentice has laughed.
    const evidence = await step.waitForEvent("wait-for-evidence", {
      event: evidenceSubmitted,
      if: "async.data.assessmentId == event.data.assessmentId",
      timeout: process.env.EVIDENCE_TIMEOUT ?? "60s",
    });

    if (!evidence) {
      await step.run("send-panel-home", async () => {
        await saveStepStatus(assessmentId, "wait-for-evidence", "timed out");
        await saveAssessment(assessmentId, {
          status: "dismissed",
          dismissal: "You never laughed. The panel has gone home.",
        });
      });
      return { assessmentId, outcome: "never laughed" };
    }

    const { laugh, smile } = evidence.data;

    await step.run("check-evidence", async () => {
      await saveStepStatus(assessmentId, "wait-for-evidence", "completed");
      await showStep(assessmentId, "check-evidence", async () => {
        await saveAssessment(assessmentId, { status: "grading", laugh });
        const reason = reasonToDismiss(laugh);
        // Fail fast: silence will still be silence on the fourth try, so don't retry.
        if (reason) throw new NonRetriableError(reason);
      });
    });

    const strength = await step.run("measure-laugh", () =>
      showStep(assessmentId, "measure-laugh", async () => {
        const result = laughStrength(laugh);
        await saveAssessment(assessmentId, { laughStrength: result });
        return result;
      }),
    );

    const score = await step.run("score-deadpan", () =>
      showStep(assessmentId, "score-deadpan", async () => {
        // No camera yet, so the panel takes the apprentice's word that they didn't smile.
        const result = deadpanScore(strength, smile?.maxSmile ?? 0);
        await saveAssessment(assessmentId, { deadpanScore: result });
        return result;
      }),
    );

    const verdict = await step.run("write-verdict", () =>
      showStep(assessmentId, "write-verdict", async () => writeVerdict(score)),
    );

    await step.run("issue-certificate", () =>
      showStep(assessmentId, "issue-certificate", () => saveAssessment(assessmentId, { verdict, status: "issued" })),
    );

    await step.sendEvent(
      "announce-certificate",
      certificateIssued.create({ assessmentId, apprenticeId, deadpanScore: score, verdict }),
    );

    return { assessmentId, outcome: "certificate issued", deadpanScore: score };
  },
);
