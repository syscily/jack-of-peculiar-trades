import type { Timeline } from "@/lib/types";
import { DarkDisplay } from "./DarkDisplay";

type Props = {
  /** How many reports the Lab has taken from this page. */
  received: number;
  /** What record-laugh-timeline has stored. It isn't there until the first batch is. */
  timeline?: Timeline;
};

/** Trial 1's reports on their way in, and the batches they're stored in. */
export function SampleIntake({ received, timeline }: Props) {
  return (
    <DarkDisplay
      rows={[
        { label: "SAMPLES RECEIVED", count: String(received) },
        { label: "STATUS", status: timeline ? "BATCH SEALED" : "COLLECTING" },
      ]}
      note={timeline ? readout(timeline) : "Every second: how loud, how high and how long you laugh, and how much you smile."}
    />
  );
}

function readout({ received, writes }: Timeline): string {
  const samples = `${received} ${received === 1 ? "sample" : "samples"}`;
  return writes === 1 ? `Readout recorded: one batch of ${samples}.` : `Readout recorded: ${writes} batches, ${samples} in all.`;
}
