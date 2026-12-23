import { DECOYS, decoysAhead } from "@/lib/rush";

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
  const ahead = isIn ? 0 : admitted === null ? "–" : decoysAhead(admitted);
  return (
    <div className="intake">
      <div>
        <p>DECOYS AHEAD</p>
        {/* The key makes each new number a new element, so it ticks into place. */}
        <strong key={ahead} className="tick">
          {ahead}
        </strong>
      </div>
      <div>
        <p>YOUR STATUS</p>
        <strong className="intake-status">{isIn ? "ADMITTED" : "WAITING"}</strong>
      </div>
      <p className="intake-note" aria-live="polite">
        {isIn ? (outcome ?? "Your case is open.") : admitted === null ? "Counting the line…" : `${admitted} of ${DECOYS} admitted`}
      </p>
    </div>
  );
}
