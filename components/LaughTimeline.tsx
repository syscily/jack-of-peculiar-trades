import { TAKE_MS } from "@/lib/scoring";
import { SMILE_THRESHOLD } from "@/lib/smile";
import { firstSmileAt } from "@/lib/timeline";
import type { Reading } from "@/lib/types";

const WIDTH = 320;
const HEIGHT = 130;
const LEFT = 8;
const RIGHT = WIDTH - 12;
const TOP = 16;
const BOTTOM = HEIGHT - 20;

const x = (ms: number) => LEFT + (Math.min(ms, TAKE_MS) / TAKE_MS) * (RIGHT - LEFT);
const y = (level: number) => BOTTOM - level * (BOTTOM - TOP);
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
const percent = (level: number) => `${Math.round(level * 100)}%`;

type Props = { readings: Reading[]; maxSmile: number; maxSmileAtMs: number };

/** How the take went, second by second. The certificate's own smile decides whether there was one. */
export function LaughTimeline({ readings, maxSmile, maxSmileAtMs }: Props) {
  const smiledAt = maxSmile >= SMILE_THRESHOLD ? (firstSmileAt(readings) ?? maxSmileAtMs) : null;
  const laughs = readings.map(({ elapsedMs, laugh }) => ({ ms: elapsedMs, level: laugh }));
  const smiles = readings.flatMap(({ elapsedMs, smile }) => (smile === undefined ? [] : { ms: elapsedMs, level: smile }));
  const inWords = readings
    .map((r) => `${seconds(r.elapsedMs)}: laugh ${percent(r.laugh)}, smile ${r.smile === undefined ? "unseen" : percent(r.smile)}`)
    .join("; ");

  return (
    <figure className="timeline">
      <p className="timeline-key" aria-hidden="true">
        <span className="laugh">● Laugh</span> <span className="smile">■ Smile</span>
      </p>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`Your take, second by second. ${inWords}.`}>
        <line className="axis" x1={LEFT} x2={RIGHT} y1={BOTTOM} y2={BOTTOM} />
        {[0, 1, 2, 3, 4, 5].map((second) => (
          <text key={second} x={x(second * 1000)} y={HEIGHT - 5} textAnchor="middle">
            {second}s
          </text>
        ))}
        <line className="threshold" x1={LEFT} x2={RIGHT} y1={y(SMILE_THRESHOLD)} y2={y(SMILE_THRESHOLD)} />
        <text x={LEFT} y={y(SMILE_THRESHOLD) - 4}>
          a smile
        </text>
        <Line name="laugh" points={laughs} />
        <Line name="smile" points={smiles} />
        {smiledAt !== null && (
          <>
            <line className="crept-in" x1={x(smiledAt)} x2={x(smiledAt)} y1={TOP - 2} y2={BOTTOM} />
            <text x={x(smiledAt)} y={TOP - 5} textAnchor="middle">
              {seconds(smiledAt)}
            </text>
          </>
        )}
      </svg>
      <figcaption>
        {smiledAt === null ? "Your face held the whole way." : `Your smile crept in at ${seconds(smiledAt)}.`}
      </figcaption>
    </figure>
  );
}

function Line({ name, points }: { name: "laugh" | "smile"; points: { ms: number; level: number }[] }) {
  return (
    <g className={name}>
      <polyline points={points.map(({ ms, level }) => `${x(ms)},${y(level)}`).join(" ")} />
      {points.map(({ ms, level }) => (
        <g key={ms}>
          <title>{`${name === "laugh" ? "Laugh" : "Smile"} at ${seconds(ms)}: ${percent(level)}`}</title>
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
