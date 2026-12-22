import { reportListener } from "@/lib/listeners";
import { countCertificates, saveListenerReport } from "@/lib/store";
import { inngest } from "../client";
import { certificateIssued } from "../events";

/** The guild's running count: laughs graded, and straight faces kept. */
export const tallyCertificates = inngest.createFunction(
  {
    id: "tally-certificates",
    triggers: [certificateIssued],
    // Batching: one run counts up to 5 certificates, or however many came in 10 seconds.
    batchEvents: { maxSize: 5, timeout: "10s" },
  },
  async ({ events, step, attempt, maxAttempts }) => {
    const certificates = events.map((event) => event.data);
    const ids = certificates.map(({ assessmentId }) => assessmentId);

    return step.run("count-certificates", () =>
      reportListener("tally-certificates", ids, { attempt, maxAttempts }, async () => {
        const tally = await countCertificates(certificates);
        await saveListenerReport("tally-certificates", ids, { status: "done", batchSize: ids.length, ...tally });
        return tally;
      }),
    );
  },
);
