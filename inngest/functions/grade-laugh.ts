import { experiment, NonRetriableError } from "inngest";
import { chooseAssignment, directionOf } from "@/lib/assignment";
import { GENERIC_TIPS, pickTip, TAILORED_TIPS } from "@/lib/halftime";
import {
  askedBoard,
  between,
  choseProtocol,
  drewNote,
  failedFast,
  type Finding,
  heardLaughter,
  intake,
  laughArrived,
  measuredLaugh,
  measuredMouth,
  measuredSmile,
  nothingArrived,
  oneClerk,
  scoredTrial1,
  settled,
} from "@/lib/instrument-log";
import { isLaughter } from "@/lib/laughter";
import { mouthOpening } from "@/lib/mouth";
import { noteInLog } from "@/lib/note-in-log";
import { deadpanScore, facePoints, laughCertainty, laughPoints } from "@/lib/scoring";
import { showStep } from "@/lib/show-step";
import { biggestSmile, SMILE_THRESHOLD } from "@/lib/smile";
import { saveAssessment, saveStepStatus } from "@/lib/store";
import { explainDismissal, whyUngradeable } from "@/lib/ungradeable";
import { faultIn, parseEvidence, readEvidence } from "@/lib/validate";
import { CHAIR_UNAVAILABLE } from "@/lib/verdict";
import { inngest } from "../client";
import { ONE_CLERK } from "../concurrency";
import { assessmentDismissed, assessmentOpened, assessmentStarted, certificateIssued, evidenceSubmitted } from "../events";
import { panelChair } from "./panel-chair";
import { scoreTake2 } from "./score-take-2";

export const gradeLaugh = inngest.createFunction(
  {
    id: "grade-laugh",
    triggers: [assessmentOpened],
    retries: 4, // Each step retries on its own; finished steps are skipped.
    concurrency: ONE_CLERK,
    // Cancel: starting again abandons the last attempt. The second condition keeps a run from cancelling itself.
    cancelOn: [
      {
        event: assessmentStarted,
        if: "event.data.apprenticeId == async.data.apprenticeId && event.data.assessmentId != async.data.assessmentId",
      },
    ],
    // Runs once if grading fails for good. It's a function of its own, without the clerk, so it only announces why. For
    // a sample that failed fast, check-evidence has written that down already.
    onFailure: async ({ event, error, step }) => {
      const { assessmentId, apprenticeId } = event.data.event.data;
      const reason = explainDismissal(error.message);
      await step.sendEvent(
        "announce-dismissal",
        assessmentDismissed.create({ assessmentId, apprenticeId, reason }, { id: `dismissed-${assessmentId}` }),
      );
    },
  },
  async ({ event, step, group, defer, runId, attempt, maxAttempts }) => {
    const { assessmentId, apprenticeId } = event.data;
    const tries = { attempt, maxAttempts, runId };
    const note = (stepId: string, ...findings: Finding[]) => noteInLog(assessmentId, { ...tries, stepId }, ...findings);

    // Durable step: once this succeeds its result is saved, and retries skip past it.
    await step.run("open-assessment", () =>
      showStep(assessmentId, "open-assessment", tries, async () => {
        // What intake did is written here, because seat-apprentice only knows how long someone waited once they're through.
        await note("open-assessment", ...intake(event.data, between(event.data.startedAt, event.ts)), oneClerk());
        await saveAssessment(assessmentId, { assessmentId, apprenticeId, status: "waiting" });
        await saveStepStatus(assessmentId, "wait-for-evidence", "waiting");
      }),
    );

    // Wait for event: the run pauses here, using no compute, until this trainee has laughed.
    const submitted = await step.waitForEvent("wait-for-evidence", {
      event: evidenceSubmitted,
      match: "data.assessmentId", // only this assessment's laugh
      timeout: process.env.EVIDENCE_TIMEOUT ?? "60s",
    });

    if (!submitted) {
      await step.run("send-panel-home", async () => {
        await note("send-panel-home", nothingArrived("laugh", between(event.ts, Date.now())));
        await saveStepStatus(assessmentId, "wait-for-evidence", "timed out");
        await saveAssessment(assessmentId, {
          status: "dismissed",
          dismissal: "No sample received. The Review Board has gone home.",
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
      return showStep(assessmentId, "check-evidence", tries, async () => {
        const reason = whyUngradeable(submitted.data);
        await note(
          "check-evidence",
          laughArrived(between(event.ts, submitted.ts)),
          settled(between(submitted.data.lastReportAt, submitted.ts)),
          ...(heard && heard.laughConfidence !== null ? [heardLaughter(isLaughter(heard))] : []),
          ...(reason ? [failedFast(explainDismissal(reason), attempt)] : []),
        );
        // Without this, Inngest would retry 4 more times (5 attempts in total), and the music would still be music.
        if (reason) {
          // Written down here, while this step has the clerk, so the page hears at once. onFailure comes a while later.
          await saveAssessment(assessmentId, { status: "dismissed", dismissal: explainDismissal(reason) });
          throw new NonRetriableError(reason, { cause: faultIn(submitted.data) });
        }
        const evidence = parseEvidence(submitted.data);
        await saveAssessment(assessmentId, { status: "grading", laugh: evidence.laugh });
        return evidence;
      });
    });

    const strength = await step.run("measure-laugh", () =>
      showStep(assessmentId, "measure-laugh", tries, async () => {
        const result = laughCertainty(laugh);
        await saveAssessment(assessmentId, { laughCertainty: result });
        await note("measure-laugh", measuredLaugh(result));
        return result;
      }),
    );

    const { maxSmile } = await step.run("measure-smile", () =>
      showStep(assessmentId, "measure-smile", tries, async () => {
        const { smile: maxSmile, atMs: maxSmileAtMs } = biggestSmile(smile.smileTimeline);
        await saveAssessment(assessmentId, { maxSmile, maxSmileAtMs });
        await note("measure-smile", measuredSmile(maxSmile, maxSmileAtMs));
        return { maxSmile, maxSmileAtMs };
      }),
    );

    const mouth = await step.run("measure-mouth", () =>
      showStep(assessmentId, "measure-mouth", tries, async () => {
        const result = mouthOpening(smile.smileTimeline);
        await note("measure-mouth", measuredMouth(result));
        return result;
      }),
    );

    const score = await step.run("score-deadpan", async () => {
      const result = await showStep(assessmentId, "score-deadpan", tries, async () => {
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
    // Only for someone who was held for advice before this take: did the face hold?
    if (event.data.smiledLastTime) {
      await step.score("record-face-after-advice", { name: "face-held-after-advice", value: maxSmile < SMILE_THRESHOLD });
    }

    // Invoke: calls another function like a colleague, and pauses here until it returns the verdict.
    let verdict = CHAIR_UNAVAILABLE;
    try {
      verdict = await step.invoke("ask-panel-chair", {
        function: panelChair,
        data: { assessmentId, laughCertainty: strength, maxSmile },
        timeout: "30s", // Wait at most 30s for the chair; the page gives up at 45.
      });
    } catch {
      // The chair ran out of retries, or of time. The marks are already in, so they stand without it.
    }
    const chairStatus = verdict === CHAIR_UNAVAILABLE ? "unavailable" : "completed";

    const assignment = await step.run("choose-assignment", async () => {
      await saveStepStatus(assessmentId, "ask-panel-chair", chairStatus);
      return showStep(assessmentId, "choose-assignment", tries, async () => {
        const result = chooseAssignment(laugh, mouth);
        await saveAssessment(assessmentId, { assignment: result });
        await note(
          "choose-assignment",
          choseProtocol(result),
          askedBoard(chairStatus === "completed"),
          scoredTrial1(score, maxSmile < SMILE_THRESHOLD),
        );
        return result;
      });
    });

    const pickFrom = (tips: string[]) =>
      showStep(assessmentId, "halftime-tip", tries, async () => {
        const result = pickTip(tips);
        await saveAssessment(assessmentId, { tip: result });
        await note("halftime-tip", drewNote());
        return result;
      });

    // Agent evals, part 2: an experiment. Each run gets one kind of tip at random, and keeps it on retries.
    const { result: tip, experimentRef } = await group.experiment("halftime-tip", {
      variants: {
        tailored: () => step.run("pick-tailored-tip", () => pickFrom(TAILORED_TIPS[directionOf(assignment)])),
        generic: () => step.run("pick-generic-tip", () => pickFrom(GENERIC_TIPS)),
      },
      select: experiment.weighted({ tailored: 50, generic: 50 }),
    });

    await step.run("issue-certificate", () =>
      showStep(assessmentId, "issue-certificate", tries, () => saveAssessment(assessmentId, { verdict, status: "issued" })),
    );

    // Fan-out: anything that should happen after the Results are issued listens for this event. Grading doesn't wait for any of it.
    await step.sendEvent(
      "announce-certificate",
      certificateIssued.create(
        {
          assessmentId,
          apprenticeId,
          deadpanScore: score,
          straightFacePoints: facePoints(maxSmile),
          laughterPoints: laughPoints(strength),
          verdict,
          keptStraightFace: maxSmile < SMILE_THRESHOLD,
          tip,
        },
        // Same Results, same id: duplicates are ignored for 24 hours.
        { id: `certificate-${assessmentId}` },
      ),
    );

    // Starts when this run ends. Its scores are credited to this run and to the tip it was given.
    defer("score-take-2", {
      function: scoreTake2,
      data: { assessmentId, assignment },
      experiment: experimentRef,
    });

    return { assessmentId, outcome: "certificate issued", deadpanScore: score };
  },
);
