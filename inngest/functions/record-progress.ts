import { reportListener } from "@/lib/listeners";
import { saveListenerReport, saveToHistory } from "@/lib/store";
import { inngest } from "../client";
import { certificateIssued } from "../events";

/** Each apprentice is graded on their own curve: their own history, never anyone else's. */
export const recordProgress = inngest.createFunction(
  // No ONE_CLERK: this writes the apprentice's history, not the assessment file.
  { id: "record-progress", triggers: [certificateIssued] },
  async ({ event, step, attempt, maxAttempts }) => {
    const { assessmentId, apprenticeId, deadpanScore, straightFacePoints, laughterPoints } = event.data;

    // History is kept by assessment id, so saving the same one twice changes nothing.
    await step.run("save-progress", () =>
      reportListener("record-progress", assessmentId, { attempt, maxAttempts }, async () => {
        await saveToHistory(apprenticeId, assessmentId, event.ts ?? Date.now(), {
          overall: Math.round(deadpanScore * 100),
          straightFace: straightFacePoints,
          laughter: laughterPoints,
        });
        await saveListenerReport("record-progress", assessmentId, { status: "saved" });
      }),
    );
  },
);
