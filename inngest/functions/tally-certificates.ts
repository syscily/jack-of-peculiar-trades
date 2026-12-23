import { between, startedByCertificate } from "@/lib/instrument-log";
import { reportListener } from "@/lib/listeners";
import { noteInLog } from "@/lib/note-in-log";
import { countCertificate, saveListenerReport } from "@/lib/store";
import { inngest } from "../client";
import { certificateIssued } from "../events";

/** The guild's running count: laughs graded, and straight faces kept. */
export const tallyCertificates = inngest.createFunction(
  { id: "tally-certificates", triggers: [certificateIssued] },
  async ({ event, step, runId, attempt, maxAttempts }) => {
    const { assessmentId, keptStraightFace } = event.data;

    // Steps run at least once, so the tally uses sets: counting the same assessment twice changes nothing.
    await step.run("count-certificate", () =>
      reportListener("tally-certificates", assessmentId, { attempt, maxAttempts }, async () => {
        const startedAt = Date.now();
        const tally = await countCertificate(assessmentId, keptStraightFace);
        const started = startedByCertificate("tally-certificates · count-certificate", attempt ? null : between(event.ts, startedAt));
        await noteInLog(assessmentId, { runId, stepId: "count-certificate", attempt }, started);
        await saveListenerReport("tally-certificates", assessmentId, { status: "done", ...tally });
      }),
    );
  },
);
