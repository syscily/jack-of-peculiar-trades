import { invoke, staticSchema } from "inngest";
import { showStep } from "@/lib/show-step";
import { writeVerdict } from "@/lib/verdict";
import { inngest } from "../client";

type Performance = { assessmentId: string; laughCertainty: number; maxSmile: number };

/** Writes the verdict. No event starts this one: grade-laugh calls it directly, and waits for the answer. */
export const panelChair = inngest.createFunction(
  {
    id: "panel-chair",
    triggers: [invoke(staticSchema<Performance>())],
    // Throttling: the chair won't be rushed. After 10 quick verdicts it's one every 6 seconds, and people wait in line.
    throttle: { limit: 10, period: "1m" },
    // Its own retries: if the chair stumbles, only the verdict is tried again, not the grading.
    retries: 2,
  },
  async ({ event, step }) => {
    const { assessmentId, laughCertainty, maxSmile } = event.data;
    return step.run("write-verdict", () =>
      showStep(assessmentId, "write-verdict", async () => writeVerdict({ laughCertainty, maxSmile })),
    );
  },
);
