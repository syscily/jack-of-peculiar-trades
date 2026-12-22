import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { gradeLaugh } from "@/inngest/functions/grade-laugh";
import { scoreImprovement } from "@/inngest/functions/score-improvement";

export const maxDuration = 60;

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [gradeLaugh, scoreImprovement],
});
