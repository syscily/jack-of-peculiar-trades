import { TAKE_MS } from "@/lib/scoring";
import { SMILE_THRESHOLD } from "@/lib/smile";
import { firstSmileAt } from "@/lib/timeline";
import type { Reading } from "@/lib/types";

const WIDTH = 320;
const HEIGHT = 170;
const LEFT = 8;
const RIGHT = WIDTH - 12;
const LANE_HEIGHT = 46;
/** Where each lane's zero line is. */
const LAUGH_LANE = 66;
const SMILE_LANE = 146;

const x = (ms: number) => LEFT + (Math.min(ms, TAKE_MS) / TAKE_MS) * (RIGHT - LEFT);
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
const percent = (level: number) => `${Math.round(level * 100)}%`;

type Props = { readings: Reading[]; maxSmile: number; maxSmileAtMs: number };

/** How the take went, second by second. The certificate's own smile decides whether there was one. */
export function LaughTimeline({ readings, maxSmile, maxSmileAtMs }: Props) {
  const smiledAt = maxSmile >= SMILE_THRESHOLD ? (firstSmileAt(readings) ?? maxSmileAtMs) : null;
  const laughs = readings.map(({ elapsedMs, laugh }) => ({ ms: elapsedMs, level: laugh }));
  const smiles = readings.flatMap(({ elapsedMs, smile }) => (smile === undefined ? [] : { ms: elapsedMs, level: smile }));
  const threshold = SMILE_LANE - SMILE_THRESHOLD * LANE_HEIGHT;
  const inWords = readings
    .map((r) => `${seconds(r.elapsedMs)}: laughter ${percent(r.laugh)}, smile ${r.smile === undefined ? "unseen" : percent(r.smile)}`)
    .join("; ");

  return (
    <figure className="timeline">
      <p className="eyebrow">Readout</p>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`Your trial, second by second. ${inWords}.`}>
        <Lane name="laugh" bottom={LAUGH_LANE} points={laughs} />
        <line className="threshold" x1={LEFT} x2={RIGHT} y1={threshold} y2={threshold} />
        <text x={RIGHT} y={threshold - 5} textAnchor="end">
          smile threshold
        </text>
        {smiledAt !== null && (
          <line className="crept-in" x1={x(smiledAt)} x2={x(smiledAt)} y1={SMILE_LANE - LANE_HEIGHT} y2={SMILE_LANE} />
        )}
        <Lane name="smile" bottom={SMILE_LANE} points={smiles} />
        {[0, 1, 2, 3, 4, 5].map((second) => (
          <text key={second} x={x(second * 1000)} y={HEIGHT - 5} textAnchor="middle">
            {second}s
          </text>
        ))}
      </svg>
      <figcaption>
        {smiledAt === null ? "Your face held the whole way." : `Your smile crept in at ${seconds(smiledAt)}.`}
      </figcaption>
    </figure>
  );
}

type LaneProps = { name: "laugh" | "smile"; bottom: number; points: { ms: number; level: number }[] };

function Lane({ name, bottom, points }: LaneProps) {
  const label = name === "laugh" ? "Laughter" : "Smile";
  const y = (level: number) => bottom - level * LANE_HEIGHT;
  return (
    <g className={name}>
      <text className="lane-name" x={LEFT} y={bottom - LANE_HEIGHT - 6}>
        {label}
      </text>
      <line className="axis" x1={LEFT} x2={RIGHT} y1={bottom} y2={bottom} />
      <polyline points={points.map(({ ms, level }) => `${x(ms)},${y(level)}`).join(" ")} />
      {points.map(({ ms, level }) => (
        <g key={ms}>
          <title>{`${label} at ${seconds(ms)}: ${percent(level)}`}</title>
          <circle className="target" cx={x(ms)} cy={y(level)} r={12} />
          {name === "laugh" ? (
            <circle cx={x(ms)} cy={y(level)} r={4} />
          ) : (
            <rect x={x(ms) - 4} y={y(level) - 4} width={8} height={8} />
          )}
        </g>
      ))}
    </g>
  );
}
