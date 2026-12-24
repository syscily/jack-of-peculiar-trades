import { finalTake, QUIET_S } from "@/lib/reports";
import { inngest } from "../client";
import { evidenceSubmitted, laughReported } from "../events";

/** Decides when a laugh is over, then hands its last report to the waiting Review Board. */
export const finishLaugh = inngest.createFunction(
  {
    id: "finish-laugh",
    triggers: [laughReported],
    // Debounce: each report restarts the clock. Only the last gets here, so each covers the whole laugh so far.
    debounce: {
      key: "event.data.assessmentId", // each assessment settles on its own
      period: `${QUIET_S}s`, // this much quiet = the laugh is over
      timeout: "15s", // a never-ending stream still gets graded
    },
  },
  async ({ event, step }) => {
    // Safe to repeat: the Review Board waits for one of these, and nothing hears a second.
    await step.sendEvent("submit-final-take", evidenceSubmitted.create({ ...finalTake(event.data), lastReportAt: event.ts }));
  },
);
