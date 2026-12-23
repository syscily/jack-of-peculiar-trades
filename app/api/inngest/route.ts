import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { finishLaugh } from "@/inngest/functions/finish-laugh";
import { gradeLaugh } from "@/inngest/functions/grade-laugh";
import { panelChair } from "@/inngest/functions/panel-chair";
import { recordDismissal } from "@/inngest/functions/record-dismissal";
import { recordLaughTimeline } from "@/inngest/functions/record-laugh-timeline";
import { scheduleRetake } from "@/inngest/functions/schedule-retake";
import { scoreTake2 } from "@/inngest/functions/score-take-2";
import { seatApprentice } from "@/inngest/functions/seat-apprentice";
import { tallyCertificates } from "@/inngest/functions/tally-certificates";

export const maxDuration = 60;

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    seatApprentice,
    gradeLaugh,
    finishLaugh,
    recordLaughTimeline,
    recordDismissal,
    panelChair,
    scheduleRetake,
    tallyCertificates,
    scoreTake2,
  ],
});
