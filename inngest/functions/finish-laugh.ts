import { finalTake } from "@/lib/reports";
import { inngest } from "../client";
import { evidenceSubmitted, laughReported } from "../events";

/** Decides when a laugh is over, then hands its last report to the waiting panel. */
export const finishLaugh = inngest.createFunction(
  {
    id: "finish-laugh",
    triggers: [laughReported],
    // Debounce: each report restarts the clock. Only the last gets here, so each covers the whole laugh so far.
    debounce: {
      key: "event.data.assessmentId", // each assessment settles on its own
      period: "2s", // 2 quiet seconds = the laugh is over
      timeout: "15s", // a never-ending stream still gets graded
    },
  },
  async ({ event, step }) => {
    // Safe to repeat: the panel waits for one of these, and nothing hears a second.
    await step.sendEvent("submit-final-take", evidenceSubmitted.create({ ...finalTake(event.data), lastReportAt: event.ts }));
  },
);
