import { tracked } from "@/lib/ledger";
import * as store from "@/lib/store";
import { inngest } from "../client";
import { attemptAssessed, attemptHeard } from "../events";

// After each assessment the guild allows some time to practice, then files a summons.
export const summonApprentice = inngest.createFunction(
  {
    id: "summon-apprentice",
    triggers: [attemptAssessed],
    // A new audible attempt by the same apprentice, in the same trade, ends this run while it sleeps.
    // `event` is the attempt.assessed that started the run; `async` is the new attempt.heard.
    cancelOn: [
      {
        event: attemptHeard,
        if: "async.data.apprenticeId == event.data.apprenticeId && async.data.trade == event.data.trade",
      },
    ],
  },
  async ({ event, step }) => {
    const { attemptId } = event.data;

    // One saved deadline, shared by the page's countdown and the sleep below.
    const deadline = await step.run("set-deadline", () =>
      tracked(attemptId, "set-deadline", async () => {
        const seconds = Number(process.env.PRACTICE_SECONDS ?? 10);
        const practiceEndsAt = new Date(Date.now() + seconds * 1000).toISOString();
        await store.updateAttempt(attemptId, { practiceEndsAt });
        return practiceEndsAt;
      }),
    );

    // The run is parked while it sleeps, using no compute, whether for 10 seconds or a week.
    await step.sleepUntil("practice-period", deadline);

    // Only reached if nothing cancelled the run.
    await step.run("file-summons", () =>
      tracked(attemptId, "file-summons", () =>
        store.updateAttempt(attemptId, { summonedAt: new Date().toISOString() }),
      ),
    );

    return { attemptId, summoned: true };
  },
);
