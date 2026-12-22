import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { gradeLaugh } from "@/inngest/functions/grade-laugh";
import { scoreTake2 } from "@/inngest/functions/score-take-2";

export const maxDuration = 60;

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [gradeLaugh, scoreTake2],
});
