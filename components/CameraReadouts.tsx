import { useState } from "react";
import type { Face, Point } from "@/lib/face";
import { type LiveSigns, TRACE_POINTS } from "@/lib/live-signs";

/** Room for the longest callout, and for the line that leads to it. */
const CALLOUT_WIDTH = 160;
const LEADER = 14;
/** From one callout to the next. Upwards, because the trace may cover what is below. */
const LINE = 24;

type Props = {
  signs: LiveSigns;
  /** Where the face is, in pixels on the panel. Null if there isn't one. */
  face: Face | null;
  panelWidth: number;
};

/** Drawn over the camera while it records: a scan line, the model's own landmarks, and what the Lab makes of them. */
export function CameraReadouts({ signs: { trace, isLaughing, isSmiling, mouth }, face: current, panelWidth }: Props) {
  // If the face goes out of view its dots are hidden, not removed, or they'd all pop in again.
  const [last, setLast] = useState(current);
  if (current && current !== last) setLast(current);
  const face = current ?? last;
  return (
    <div className="readouts" aria-hidden="true">
      <div className="scan" />
      {face && (
        <svg className="landmarks" style={{ visibility: current ? "visible" : "hidden" }}>
          <Callouts {...{ face, panelWidth, isLaughing, isSmiling, mouth }} />
          {[face.eyeA, face.eyeB, face.nose, face.lips, face.lowerLip, face.cornerA, face.cornerB].map(({ x, y }, i) => (
            <circle key={i} className={isSmiling && i > 4 ? "landmark smiling" : "landmark"} cx={x} cy={y} r="3" />
          ))}
        </svg>
      )}
      <div className="scope">
        <span>LAUGHTER</span>
        <svg viewBox={`0 0 ${TRACE_POINTS - 1} 1`} preserveAspectRatio="none">
          <polyline points={trace.map((level, i) => `${TRACE_POINTS - trace.length + i},${(0.95 - level * 0.9).toFixed(3)}`).join(" ")} />
        </svg>
      </div>
    </div>
  );
}

type CalloutsProps = Omit<Props, "signs"> & Pick<LiveSigns, "isLaughing" | "isSmiling" | "mouth"> & { face: Face };

/** Beside the face, on the side with more room. */
function Callouts({ face, panelWidth, isLaughing, isSmiling, mouth }: CalloutsProps) {
  const isOnRight = face.nose.x < panelWidth / 2;
  const outermost = isOnRight ? Math.max : Math.min;
  const edge = outermost(face.sideA.x, face.sideB.x);
  const x = isOnRight
    ? Math.min(edge + LEADER, panelWidth - CALLOUT_WIDTH)
    : Math.max(edge - LEADER, CALLOUT_WIDTH);
  const corner = (face.cornerA.x > face.cornerB.x) === isOnRight ? face.cornerA : face.cornerB;
  const side = { x, anchor: isOnRight ? ("start" as const) : ("end" as const) };
  return (
    <>
      <Callout from={corner} {...side} y={corner.y} isAnomaly={isSmiling}>
        {isSmiling ? "ANOMALY DETECTED: SMILE" : "MOUTH CORNERS: LEVEL"}
      </Callout>
      {mouth !== null && (
        <Callout from={face.lowerLip} {...side} y={corner.y - LINE}>
          {`MOUTH OPEN: ${mouth}%`}
        </Callout>
      )}
      {isLaughing && (
        <Callout from={face.lips} {...side} y={face.nose.y - 20}>
          LAUGHTER: DETECTED
        </Callout>
      )}
    </>
  );
}

type CalloutProps = { from: Point; x: number; y: number; anchor: "start" | "end"; isAnomaly?: boolean; children: string };

function Callout({ from, x, y, anchor, isAnomaly, children }: CalloutProps) {
  const gap = anchor === "start" ? -5 : 5;
  return (
    <g className={isAnomaly ? "callout anomaly" : "callout"}>
      <line x1={from.x} y1={from.y} x2={x + gap} y2={y} />
      <text x={x} y={y + 4} textAnchor={anchor}>
        {children}
      </text>
    </g>
  );
}
