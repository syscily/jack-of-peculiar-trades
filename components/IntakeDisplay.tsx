import { DECOYS, decoysAhead } from "@/lib/rush";
import { DarkDisplay } from "./DarkDisplay";

type Props = {
  /** How many decoys have been let in, or null until the first count. */
  admitted: number | null;
  /** The trainee has been let in too. */
  isIn: boolean;
  /** How it went, from the Instrument log. */
  outcome?: string;
};

/** The line in a rush, as the throttle lets it through. */
export function IntakeDisplay({ admitted, isIn, outcome }: Props) {
  const ahead = isIn ? "0" : admitted === null ? "–" : String(decoysAhead(admitted));
  const soFar = admitted === null ? "Counting the line…" : `${admitted} of ${DECOYS} admitted`;
  return (
    <DarkDisplay
      rows={[
        { label: "DECOYS AHEAD", count: ahead },
        { label: "YOUR STATUS", status: isIn ? "ADMITTED" : "WAITING" },
      ]}
      note={isIn ? (outcome ?? "Your case is open.") : soFar}
    />
  );
}
