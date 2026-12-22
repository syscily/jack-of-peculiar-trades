import { Inngest } from "inngest";
import { scoreMiddleware } from "inngest/experimental";

export const inngest = new Inngest({
  id: "jack-of-peculiar-trades",
  // Adds step.score, for agent evals.
  middleware: [scoreMiddleware()],
  // Hand back to Inngest well before the serve route's 60 s limit (app/api/inngest/route.ts).
  checkpointing: { maxRuntime: "40s" },
});
