import { finishLaugh } from "./finish-laugh";
import { gradeLaugh } from "./grade-laugh";
import { panelChair } from "./panel-chair";
import { recordDismissal } from "./record-dismissal";
import { recordLaughTimeline } from "./record-laugh-timeline";
import { recordProgress } from "./record-progress";
import { rejectAttempt } from "./reject-attempt";
import { scheduleRetake } from "./schedule-retake";
import { scoreTake2 } from "./score-take-2";
import { seatApprentice } from "./seat-apprentice";
import { tallyCertificates } from "./tally-certificates";

/** Every function the app serves to Inngest. */
export const functions = [
  seatApprentice,
  gradeLaugh,
  finishLaugh,
  recordLaughTimeline,
  recordDismissal,
  panelChair,
  scheduleRetake,
  tallyCertificates,
  recordProgress,
  scoreTake2,
  rejectAttempt,
];
