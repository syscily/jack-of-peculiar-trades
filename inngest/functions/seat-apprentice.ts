import { LONGEST_WAIT_S } from "@/lib/queue";
import { inngest } from "../client";
import { assessmentOpened, assessmentStarted } from "../events";

/** The front door: decides who is assessed next, then hands them to grade-laugh. */
export const seatApprentice = inngest.createFunction(
  {
    id: "seat-apprentice",
    triggers: [assessmentStarted],
    // Throttling: a full assessment costs ~125 storage commands. 20 starts/min caps a rush at ~2,500 commands/min, so
    // even a nonstop flood takes ~3 hours to burn the 500,000 free commands a month, not minutes.
    throttle: { limit: 20, period: "1m", burst: 5 },
    timeouts: { start: `${LONGEST_WAIT_S}s` },
    // Priority: smiled last time gets 10 s of advice; mid-practice apprentices go first when the panel is busy.
    priority: { run: "event.data.smiledLastTime ? -10 : (event.data.midPractice ? 60 : 0)" },
    // Cancel: starting again gives up the old place in line.
    cancelOn: [
      {
        event: assessmentStarted,
        if: "event.data.apprenticeId == async.data.apprenticeId && event.data.assessmentId != async.data.assessmentId",
      },
    ],
  },
  async ({ event, step }) => {
    // The id makes a repeat harmless: Inngest ignores an event it has already seen, so grading never starts twice.
    const id = `opened-${event.data.assessmentId}`;
    await step.sendEvent("open-the-door", assessmentOpened.create(event.data, { id }));
  },
);
