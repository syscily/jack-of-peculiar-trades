import { NonRetriableError } from "inngest";
import { compareToBaseline } from "@/lib/compare";
import { reasonNotToAssess } from "@/lib/inspect";
import { tracked } from "@/lib/ledger";
import { rankFor } from "@/lib/rank";
import * as store from "@/lib/store";
import { findTrade } from "@/lib/trades";
import { inngest } from "../client";
import { attemptAssessed, attemptHeard, attemptSubmitted, noteResponded } from "../events";
import { coachApprentice } from "./coach-apprentice";

export const assessAttempt = inngest.createFunction(
  {
    id: "assess-attempt",
    triggers: [attemptSubmitted],
    // Runs once the assessment has failed for good, so the apprentice isn't left waiting.
    onFailure: async ({ event, error, step }) => {
      const { attemptId } = event.data.event.data;
      await step.run("record-failure", () =>
        tracked(attemptId, "record-failure", () => store.recordFailure(attemptId, error.message)),
      );
    },
  },
  async ({ event, step }) => {
    const { attemptId, apprenticeId, features, flakyCoach } = event.data;
    const trade = findTrade(event.data.trade);
    // A failure that will happen on every try: stop now instead of retrying.
    if (!trade) throw new NonRetriableError(`The guild offers no such trade: ${event.data.trade}.`);

    // Code outside a step runs again on every retry. The ledger counts it as a "replay".
    await store.recordReplay(attemptId);

    // Each step.run result is saved once it succeeds, so a retry skips straight past it.
    await step.run("inspect-attempt", () =>
      tracked(attemptId, "inspect-attempt", async () => {
        const reason = reasonNotToAssess(features);
        if (reason) throw new NonRetriableError(reason);
      }),
    );

    // The guild heard something, so this counts as practice: it cancels any summons waiting in this trade.
    await step.sendEvent("announce-attempt", attemptHeard.create({ attemptId, apprenticeId, trade: trade.slug }));

    await step.run("save-attempt", () =>
      tracked(attemptId, "save-attempt", async () => {
        await store.saveAttempt({
          id: attemptId,
          apprenticeId,
          trade: trade.slug,
          features,
          submittedAt: new Date().toISOString(),
        });
      }),
    );

    const standing = await step.run("load-baseline", () =>
      tracked(attemptId, "load-baseline", () => store.getStanding(apprenticeId, trade.slug)),
    );

    const comparison = await step.run("compare-to-baseline", () =>
      tracked(attemptId, "compare-to-baseline", async () => {
        const result = compareToBaseline(features, standing.baseline, standing.assignedDimension);
        if (result.kind === "first-attempt") {
          await store.updateStanding(apprenticeId, trade.slug, { baseline: features });
        }
        await store.updateAttempt(attemptId, { comparison: result });
        return result;
      }),
    );

    const nextDimension = await step.run("choose-next-note", () =>
      tracked(attemptId, "choose-next-note", async () => {
        const dimension = trade.dimensions[Math.floor(Math.random() * trade.dimensions.length)];
        await store.updateStanding(apprenticeId, trade.slug, { assignedDimension: dimension });
        await store.updateAttempt(attemptId, { nextDimension: dimension });
        return dimension;
      }),
    );

    // Hand the note to the coach's own function and wait for it, as if it were a step.
    const coachNote = await step.invoke("write-coach-note", {
      function: coachApprentice,
      data: { attemptId, trade: trade.slug, dimension: nextDimension, comparison, flakyCoach },
    });

    const rank = await step.run("update-rank", () =>
      tracked(attemptId, "update-rank", async () => {
        const current = await store.getStanding(apprenticeId, trade.slug);
        const improved = comparison.kind === "compared" && comparison.improved;
        const improvements = current.improvements + (improved ? 1 : 0);
        const updated = await store.updateStanding(apprenticeId, trade.slug, {
          improvements,
          rank: rankFor(improvements),
        });
        await store.updateAttempt(attemptId, { rank: updated.rank });
        return updated.rank;
      }),
    );

    // Pause until the apprentice accepts or contests the note. A timeout returns null.
    const reply = await step.waitForEvent("await-response", {
      event: noteResponded,
      match: "data.attemptId",
      timeout: process.env.NOTE_RESPONSE_TIMEOUT ?? "4s",
    });

    const response = await step.run("record-response", () =>
      tracked(attemptId, "record-response", async () => {
        const answer = reply?.data.response ?? "accepted-by-silence";
        await store.updateAttempt(attemptId, { response: answer });
        return answer;
      }),
    );

    // Start the practice period in its own run, so a new attempt can cancel it without touching this one.
    await step.sendEvent("start-practice", attemptAssessed.create({ attemptId, apprenticeId, trade: trade.slug }));

    return { attemptId, comparison, nextDimension, coachNote, rank, response };
  },
);
