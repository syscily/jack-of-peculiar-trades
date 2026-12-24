import { HALFTIME_MS } from "@/lib/halftime";
import { between, fellAsleep, startedByCertificate, wokeUp } from "@/lib/instrument-log";
import { reportListener } from "@/lib/listeners";
import { noteInLog } from "@/lib/note-in-log";
import { saveAssessment } from "@/lib/store";
import type { Assessment } from "@/lib/types";
import { inngest } from "../client";
import { ONE_CLERK } from "../concurrency";
import { assessmentStarted, certificateIssued, retakeStartedEarly } from "../events";

/** The countdown: gives the trainee ten seconds with the Technician's note, then opens Trial 2. */
export const scheduleRetake = inngest.createFunction(
  {
    id: "schedule-retake",
    triggers: [certificateIssued],
    concurrency: ONE_CLERK,
    // Cancel: either event ends the run, even while it sleeps.
    cancelOn: [
      { event: retakeStartedEarly, match: "data.assessmentId" },
      { event: assessmentStarted, if: "event.data.apprenticeId == async.data.apprenticeId" },
    ],
  },
  async ({ event, step, runId, attempt, maxAttempts }) => {
    const { assessmentId } = event.data;
    const save = (fields: Partial<Assessment>) =>
      reportListener("schedule-retake", assessmentId, { attempt, maxAttempts }, () => saveAssessment(assessmentId, fields));

    const wakeAt = await step.run("note-wake-time", async () => {
      const now = Date.now();
      const time = new Date(now + HALFTIME_MS).toISOString();
      const started = startedByCertificate("schedule-retake · note-wake-time", attempt ? null : between(event.ts, now));
      await noteInLog(assessmentId, { runId, stepId: "note-wake-time", attempt }, started, fellAsleep());
      await save({ wakeAt: time });
      return time;
    });

    // Sleep: the run pauses until the exact time the page is counting down to, using no compute.
    await step.sleepUntil("halftime", wakeAt);

    await step.run("open-take-2", async () => {
      const sleptMs = Date.now() - (Date.parse(wakeAt) - HALFTIME_MS);
      await save({ take2: "opened" });
      await noteInLog(assessmentId, { runId, stepId: "open-take-2", attempt }, wokeUp(sleptMs));
    });
  },
);
