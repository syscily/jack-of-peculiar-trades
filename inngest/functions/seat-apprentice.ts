import { INTAKE_PER_MINUTE, LONGEST_WAIT_S } from "@/lib/queue";
import { countAdmitted, countDecoy } from "@/lib/store";
import { inngest } from "../client";
import { assessmentOpened, assessmentStarted } from "../events";

// Who goes when (seconds):
//   smiled last time         → -10  held for the calibration period, even if mid-practice
//   mid-practice, no smile   → +60  jumps the line when the Lab is busy
//   everyone else            →   0
// priorityFor in lib/priority.ts mirrors this for the page, so change both together.
export const PRIORITY_RULE = "event.data.smiledLastTime ? -10 : (event.data.midPractice ? 60 : 0)";

/** Everyone shares the public line. A rush gets its own, so it never holds up anyone else. */
export const LANE_RULE = "has(event.data.lane) ? event.data.lane : 'public'";

/** Intake: decides who is assessed next, then hands them to grade-laugh. */
export const seatApprentice = inngest.createFunction(
  {
    id: "seat-apprentice",
    triggers: [assessmentStarted],
    // Throttling: a full session uses ~40 Inngest executions, and the free plan has 50,000 a month, so ~1,250 sessions. At
    // 20 starts/min, even a nonstop flood takes ~1 hour to burn them, not minutes. Storage comes second: ~215 commands a
    // session, of 500,000 free a month, lasts ~2 hours.
    throttle: { limit: INTAKE_PER_MINUTE, period: "1m", burst: 5, key: LANE_RULE },
    timeouts: { start: `${LONGEST_WAIT_S}s` },
    priority: { run: PRIORITY_RULE },
    // Cancel: starting again gives up the old place in line.
    cancelOn: [
      {
        event: assessmentStarted,
        if: "event.data.apprenticeId == async.data.apprenticeId && event.data.assessmentId != async.data.assessmentId",
      },
    ],
  },
  async ({ event, step }) => {
    const { assessmentId, lane, isDecoy } = event.data;
    if (lane && isDecoy) {
      // A decoy has done its job by waiting in line. It's counted, and opens no case.
      await step.run("count-decoy", () => countDecoy(lane, assessmentId));
      return;
    }

    // The count is for show, so the trainee gets in without it.
    const decoysAdmitted = lane ? await step.run("count-decoys-ahead", () => countAdmitted(lane).catch(() => null)) : null;
    const opened = { ...event.data, startedAt: event.ts, ...(decoysAdmitted !== null && { decoysAdmitted }) };

    // The id makes a repeat harmless: Inngest ignores an event it has already seen, so grading never starts twice.
    await step.sendEvent("open-the-door", assessmentOpened.create(opened, { id: `opened-${assessmentId}` }));
  },
);
