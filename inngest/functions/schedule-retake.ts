import { HALFTIME_MS, pickSpeech } from "@/lib/halftime";
import { reportListener } from "@/lib/listeners";
import { saveAssessment } from "@/lib/store";
import type { Assessment } from "@/lib/types";
import { inngest } from "../client";
import { assessmentStarted, certificateIssued, retakeStartedEarly } from "../events";

/** Halftime: gives the apprentice ten seconds and a speech, then opens take 2. */
export const scheduleRetake = inngest.createFunction(
  {
    id: "schedule-retake",
    triggers: [certificateIssued],
    concurrency: { scope: "env", key: "event.data.assessmentId", limit: 1 },
    // Cancel: either event ends the run, even while it sleeps.
    cancelOn: [
      { event: retakeStartedEarly, match: "data.assessmentId" },
      { event: assessmentStarted, if: "event.data.apprenticeId == async.data.apprenticeId" },
    ],
  },
  async ({ event, step, attempt, maxAttempts }) => {
    const { assessmentId, direction } = event.data;
    const save = (fields: Partial<Assessment>) =>
      reportListener("schedule-retake", [assessmentId], { attempt, maxAttempts }, () => saveAssessment(assessmentId, fields));

    const wakeAt = await step.run("note-wake-time", async () => {
      const time = new Date(Date.now() + HALFTIME_MS).toISOString();
      await save({ wakeAt: time });
      return time;
    });

    await step.run("pick-halftime-speech", async () => {
      const speech = pickSpeech(direction);
      await save({ speech });
      return speech;
    });

    // Sleep: the run pauses until the exact time the page is counting down to, using no compute.
    await step.sleepUntil("halftime", wakeAt);

    await step.run("open-take-2", () => save({ take2: "opened" }));
  },
);
