import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { assessAttempt } from "@/inngest/functions/assess-attempt";
import { coachApprentice } from "@/inngest/functions/coach-apprentice";
import { summonApprentice } from "@/inngest/functions/summon-apprentice";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [assessAttempt, coachApprentice, summonApprentice],
});
