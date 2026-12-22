// Sends 50 assessments at once to the local Dev Server. See "Watch the line" in the README.
import { Inngest } from "inngest";

const inngest = new Inngest({ id: "rush" });

await inngest.send(
  Array.from({ length: 50 }, () => ({
    name: "assessment.started",
    data: { assessmentId: crypto.randomUUID(), apprenticeId: crypto.randomUUID(), firstAttempt: true },
  })),
);
console.log("Sent 50 assessments. Watch grade-laugh in the Runs tab.");
