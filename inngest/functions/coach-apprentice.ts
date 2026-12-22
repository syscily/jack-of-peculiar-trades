import { NonRetriableError, RetryAfterError } from "inngest";
import { writeCoachNote } from "@/lib/coach";
import { tracked } from "@/lib/ledger";
import * as store from "@/lib/store";
import { findTrade } from "@/lib/trades";
import { inngest } from "../client";
import { coachInvoked } from "../events";

// The coach is its own function, with its own patience: up to 5 retries, whatever the assessment allows.
export const coachApprentice = inngest.createFunction(
  { id: "coach-apprentice", retries: 5, triggers: [coachInvoked] },
  async ({ event, step }) => {
    const { attemptId, dimension, comparison, flakyCoach } = event.data;
    const trade = findTrade(event.data.trade);
    if (!trade) throw new NonRetriableError(`The coach doesn't know the trade ${event.data.trade}.`);

    return step.run("draft-note", () =>
      tracked(attemptId, "draft-note", async (run) => {
        if ((flakyCoach || process.env.FLAKY_COACH === "1") && run <= 2) {
          // A failure that will pass soon: say when to try again instead of waiting out the default backoff.
          throw new RetryAfterError(`The coach is gathering their thoughts (try ${run} of 3).`, "1s");
        }
        const note = await writeCoachNote({ trade, dimension, comparison });
        await store.updateAttempt(attemptId, { coachNote: note });
        return note;
      }),
    );
  },
);
