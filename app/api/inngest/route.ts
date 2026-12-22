import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { finishLaugh } from "@/inngest/functions/finish-laugh";
import { gradeLaugh } from "@/inngest/functions/grade-laugh";
import { panelChair } from "@/inngest/functions/panel-chair";
import { scheduleRetake } from "@/inngest/functions/schedule-retake";
import { scoreTake2 } from "@/inngest/functions/score-take-2";
import { tallyCertificates } from "@/inngest/functions/tally-certificates";

export const maxDuration = 60;

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [gradeLaugh, finishLaugh, panelChair, scheduleRetake, tallyCertificates, scoreTake2],
});
