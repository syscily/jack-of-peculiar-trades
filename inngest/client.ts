import { Inngest } from "inngest";

export const inngest = new Inngest({
  id: "jack-of-peculiar-trades",
  // Hand back to Inngest well before the serve route's 60 s limit (app/api/inngest/route.ts).
  checkpointing: { maxRuntime: "40s" },
});
