import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { gradeLaugh } from "@/inngest/functions/grade-laugh";
import { panelChair } from "@/inngest/functions/panel-chair";
import { scheduleRetake } from "@/inngest/functions/schedule-retake";
import { scoreTake2 } from "@/inngest/functions/score-take-2";

export const maxDuration = 60;

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [gradeLaugh, panelChair, scheduleRetake, scoreTake2],
});
