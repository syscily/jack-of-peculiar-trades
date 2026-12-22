import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { gradeLaugh } from "@/inngest/functions/grade-laugh";

export const maxDuration = 60;

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [gradeLaugh],
});
