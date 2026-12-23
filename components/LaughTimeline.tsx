import { TAKE_MS } from "@/lib/scoring";
import { SMILE_THRESHOLD } from "@/lib/smile";
import { firstSmileAt } from "@/lib/timeline";
import type { Reading } from "@/lib/types";

const WIDTH = 400;
const HEIGHT = 48;
const MARGIN_X = 10;
const MARGIN_Y = 4;

const x = (ms: number) => MARGIN_X + (Math.min(ms, TAKE_MS) / TAKE_MS) * (WIDTH - 2 * MARGIN_X);
const y = (level: number) => HEIGHT - MARGIN_Y - level * (HEIGHT - 2 * MARGIN_Y);
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
const percent = (level: number) => `${Math.round(level * 100)}%`;

type Props = { readings: Reading[]; maxSmile: number; maxSmileAtMs: number };

/** How the take went, second by second. The certificate's own smile decides whether there was one. */
export function LaughTimeline({ readings, maxSmile, maxSmileAtMs }: Props) {
  const smiledAt = maxSmile >= SMILE_THRESHOLD ? (firstSmileAt(readings) ?? maxSmileAtMs) : null;
  const laughs = readings.map(({ elapsedMs, laugh }) => ({ ms: elapsedMs, level: laugh }));
  const smiles = readings.flatMap(({ elapsedMs, smile }) => (smile === undefined ? [] : { ms: elapsedMs, level: smile }));
  const mouths = readings.flatMap(({ elapsedMs, mouth }) => (mouth === undefined ? [] : { ms: elapsedMs, level: mouth }));

  return (
    <figure className="timeline">
      <p className="eyebrow">Readout</p>
      <div className="lanes">
        <Lane label="Laughter" points={laughs} />
        <Lane label="Smile" points={smiles} smiledAt={smiledAt} threshold={SMILE_THRESHOLD} />
        {mouths.length > 0 && <Lane label="Mouth" points={mouths} />}
        <p className="axis code">
          <span>0 s</span>
          <span>{TAKE_MS / 1000} s</span>
        </p>
      </div>
      <p className="lane-note">Dashed red line: smile threshold.</p>
      <figcaption>
        {smiledAt === null ? "Your face held the whole way." : `Your smile crept in at ${seconds(smiledAt)}.`}
      </figcaption>
    </figure>
  );
}

type LaneProps = {
  label: "Laughter" | "Smile" | "Mouth";
  points: { ms: number; level: number }[];
  threshold?: number;
  smiledAt?: number | null;
};

/** Hover over any moment for its reading. */
function Lane({ label, points, threshold, smiledAt = null }: LaneProps) {
  const inWords = points.map(({ ms, level }) => `${seconds(ms)}: ${percent(level)}`).join(", ");
  return (
    <>
      <span aria-hidden="true">{label}</span>
      <svg
        className={label.toLowerCase()}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${label}, second by second. ${inWords}.`}
      >
        {threshold !== undefined && <line className="threshold" x1={0} x2={WIDTH} y1={y(threshold)} y2={y(threshold)} />}
        {smiledAt !== null && <line className="crept-in" x1={x(smiledAt)} x2={x(smiledAt)} y1={0} y2={HEIGHT} />}
        <polyline points={points.map(({ ms, level }) => `${x(ms)},${y(level)}`).join(" ")} />
        {points.map(({ ms, level }) => (
          <rect key={ms} x={x(ms) - 38} width={76} height={HEIGHT}>
            <title>{`${label} at ${seconds(ms)}: ${percent(level)}`}</title>
          </rect>
        ))}
      </svg>
    </>
  );
}
