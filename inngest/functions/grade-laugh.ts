import { experiment, NonRetriableError } from "inngest";
import { chooseAssignment, directionOf, type Strategy } from "@/lib/assignment";
import { isLaughter } from "@/lib/laughter";
import { deadpanScore, inspectEvidence, laughCertainty } from "@/lib/scoring";
import { showStep } from "@/lib/show-step";
import { biggestSmile, SMILE_THRESHOLD, smileTime } from "@/lib/smile";
import { saveAssessment, saveStepStatus } from "@/lib/store";
import { readEvidence } from "@/lib/validate";
import { inngest } from "../client";
import { assessmentOpened, assessmentStarted, certificateIssued, evidenceSubmitted } from "../events";
import { panelChair } from "./panel-chair";
import { scoreTake2 } from "./score-take-2";

export const gradeLaugh = inngest.createFunction(
  {
    id: "grade-laugh",
    triggers: [assessmentOpened],
    retries: 4, // Each step retries on its own; finished steps are skipped.
    concurrency: { scope: "env", key: "event.data.assessmentId", limit: 1 }, // one clerk per assessment file
    // Cancel: starting again abandons the last attempt. The second condition keeps a run from cancelling itself.
    cancelOn: [
      {
        event: assessmentStarted,
        if: "event.data.apprenticeId == async.data.apprenticeId && event.data.assessmentId != async.data.assessmentId",
      },
    ],
    // Runs once if grading fails for good, so the apprentice is told why.
    onFailure: async ({ event, error, step }) => {
      const { assessmentId } = event.data.event.data;
      await step.run("dismiss-assessment", () =>
        saveAssessment(assessmentId, { status: "dismissed", dismissal: error.message }),
      );
    },
  },
  async ({ event, step, group, defer }) => {
    const { assessmentId, apprenticeId } = event.data;

    // Durable step: once this succeeds its result is saved, and retries skip past it.
    await step.run("open-assessment", () =>
      showStep(assessmentId, "open-assessment", async () => {
        await saveAssessment(assessmentId, { assessmentId, apprenticeId, status: "waiting" });
        await saveStepStatus(assessmentId, "wait-for-evidence", "waiting");
      }),
    );

    // Wait for event: the run pauses here, using no compute, until this apprentice has laughed.
    const submitted = await step.waitForEvent("wait-for-evidence", {
      event: evidenceSubmitted,
      if: "async.data.assessmentId == event.data.assessmentId",
      timeout: process.env.EVIDENCE_TIMEOUT ?? "60s",
    });

    if (!submitted) {
      await step.run("send-panel-home", async () => {
        await saveStepStatus(assessmentId, "wait-for-evidence", "timed out");
        await saveAssessment(assessmentId, {
          status: "dismissed",
          dismissal: "You never laughed. The panel has gone home.",
        });
      });
      return { assessmentId, outcome: "never laughed" };
    }

    // Agent evals, part 1: attach scores to this run, so Inngest can chart them over time.
    // This one comes before the check, so takes that turn out to be music are counted too.
    const heard = readEvidence(submitted.data)?.laugh;
    if (heard && heard.laughConfidence !== null) {
      await step.score("record-real-laugh", { name: "real-laugh", value: isLaughter(heard) });
    }

    const { laugh, smile } = await step.run("check-evidence", async () => {
      await saveStepStatus(assessmentId, "wait-for-evidence", "completed");
      return showStep(assessmentId, "check-evidence", async () => {
        const { evidence, reason } = inspectEvidence(submitted.data);
        // Fail fast: music, silence or an empty chair will be the same on the fourth try, so don't retry.
        if (!evidence) throw new NonRetriableError(reason);
        await saveAssessment(assessmentId, { status: "grading", laugh: evidence.laugh });
        return evidence;
      });
    });

    const strength = await step.run("measure-laugh", () =>
      showStep(assessmentId, "measure-laugh", async () => {
        const result = laughCertainty(laugh);
        await saveAssessment(assessmentId, { laughCertainty: result });
        return result;
      }),
    );

    const { maxSmile } = await step.run("measure-smile", () =>
      showStep(assessmentId, "measure-smile", async () => {
        const { smile: maxSmile, atMs: maxSmileAtMs } = biggestSmile(smile.smileTimeline);
        await saveAssessment(assessmentId, { maxSmile, maxSmileAtMs, smileTimeMs: smileTime(smile.smileTimeline) });
        return { maxSmile, maxSmileAtMs };
      }),
    );

    const score = await step.run("score-deadpan", async () => {
      const result = await showStep(assessmentId, "score-deadpan", async () => {
        const points = deadpanScore(strength, maxSmile);
        await saveAssessment(assessmentId, { deadpanScore: points });
        return points;
      });
      await saveStepStatus(assessmentId, "ask-panel-chair", "waiting");
      return result;
    });

    await step.score("record-laugh-certainty", { name: "laugh-certainty", value: strength });
    await step.score("record-deadpan-score", { name: "deadpan-score", value: score });
    await step.score("record-straight-face", { name: "no-smile-detected", value: maxSmile < SMILE_THRESHOLD });
    await step.score("record-absurd-advice", { name: "absurd-advice", value: event.data.smiledLastTime === true });

    // Invoke: calls another function like a colleague, and pauses here until it returns the verdict.
    const verdict = await step.invoke("ask-panel-chair", {
      function: panelChair,
      data: { assessmentId, laughCertainty: strength, maxSmile },
    });

    const assignBy = (strategy: Strategy) =>
      step.run("choose-assignment", async () => {
        await saveStepStatus(assessmentId, "ask-panel-chair", "completed");
        await saveStepStatus(assessmentId, "choose-coaching", "completed");
        return showStep(assessmentId, "choose-assignment", async () => {
          const result = chooseAssignment(strategy, laugh);
          await saveAssessment(assessmentId, { assignment: result });
          return result;
        });
      });

    // Agent evals, part 2: an experiment. Each run gets one coaching strategy at random, and keeps it on retries.
    const { result: assignment, experimentRef } = await group.experiment("choose-coaching", {
      variants: { opposite: () => assignBy("opposite"), more: () => assignBy("more") },
      select: experiment.weighted({ opposite: 50, more: 50 }),
    });

    await step.run("issue-certificate", () =>
      showStep(assessmentId, "issue-certificate", () => saveAssessment(assessmentId, { verdict, status: "issued" })),
    );

    // Fan-out: this one event starts both schedule-retake and tally-certificates.
    await step.sendEvent(
      "announce-certificate",
      certificateIssued.create(
        {
          assessmentId,
          apprenticeId,
          deadpanScore: score,
          verdict,
          keptStraightFace: maxSmile < SMILE_THRESHOLD,
          direction: directionOf(assignment),
        },
        { id: `certificate-${assessmentId}` }, // sent twice, it still starts them once
      ),
    );

    // Starts when this run ends. Its score is credited to this run and to the strategy it was given.
    defer("score-take-2", {
      function: scoreTake2,
      data: { assessmentId, assignment },
      experiment: experimentRef,
    });

    return { assessmentId, outcome: "certificate issued", deadpanScore: score };
  },
);
