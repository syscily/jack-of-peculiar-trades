import { reportListener } from "@/lib/listeners";
import { countCertificate, saveListenerReport } from "@/lib/store";
import { inngest } from "../client";
import { certificateIssued } from "../events";

/** The guild's running count: laughs graded, and straight faces kept. */
export const tallyCertificates = inngest.createFunction(
  { id: "tally-certificates", triggers: [certificateIssued] },
  async ({ event, step, attempt, maxAttempts }) => {
    const { assessmentId, keptStraightFace } = event.data;
    const tries = { attempt, maxAttempts };

    // Two steps, so that trouble with the second never counts a certificate twice.
    const tally = await step.run("count-certificate", () =>
      reportListener("tally-certificates", assessmentId, tries, () => countCertificate(keptStraightFace)),
    );
    await step.run("report-tally", () =>
      reportListener("tally-certificates", assessmentId, tries, () =>
        saveListenerReport("tally-certificates", assessmentId, { status: "done", ...tally }),
      ),
    );
  },
);
