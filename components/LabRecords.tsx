import { useRef } from "react";
import type { Tally } from "@/lib/types";
import { DarkDisplay } from "./DarkDisplay";
import { useSeen } from "./use-seen";

type Props = {
  /** The tally with this session in it, once tally-certificates has counted it. */
  now?: Tally;
  /** What this page last saw, from an earlier session. */
  before?: Tally;
  keptStraightFace: boolean;
};

const inWords = (count?: number) => count?.toLocaleString("en-US") ?? "–";

/** The Lab's running count. It goes up in front of whoever scrolls down to it, if this page knew the old count. */
export function LabRecords({ now, before, keptStraightFace }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const isSeen = useSeen(panel);
  const isUpdated = Boolean(now) && (isSeen || !before);
  const shown = isUpdated ? now : before;
  // Someone else's straight face may have been counted too. That one isn't this session's to celebrate.
  const straightFaces = keptStraightFace ? shown : (now ?? before);
  return (
    <section className="lab-records" aria-label="Lab records" ref={panel}>
      <DarkDisplay
        rows={[
          { label: "TRIALS CONDUCTED", count: inWords(shown?.laughs) },
          { label: "STRAIGHT FACES RECORDED", count: inWords(straightFaces?.straightFaces) },
        ]}
        note={isUpdated ? "Updated with your session." : "Review in progress…"}
      />
    </section>
  );
}
