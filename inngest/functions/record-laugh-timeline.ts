import { batched } from "@/lib/instrument-log";
import { noteInLog } from "@/lib/note-in-log";
import { saveReadings } from "@/lib/store";
import { readReading } from "@/lib/validate";
import { inngest } from "../client";
import { ONE_CLERK } from "../concurrency";
import { laughReported } from "../events";

/** Records how the laugh went, second by second. For show: grading never waits for it. */
export const recordLaughTimeline = inngest.createFunction(
  {
    id: "record-laugh-timeline",
    triggers: [laughReported],
    // Batching: one run, and one write, for up to 5 reports. finish-laugh gets the same events, but only keeps the last.
    batchEvents: { maxSize: 5, timeout: "5s", key: "event.data.assessmentId" },
    concurrency: ONE_CLERK,
  },
  async ({ events, step, runId, attempt }) => {
    const { assessmentId } = events[0].data; // the key means they all share one
    const readings = events.flatMap(({ data }) => readReading(data.reading) ?? []);
    await step.run("save-timeline", async () => {
      await saveReadings(assessmentId, runId, readings);
      await noteInLog(assessmentId, { runId, stepId: "save-timeline", attempt }, batched(events.length));
    });
  },
);
