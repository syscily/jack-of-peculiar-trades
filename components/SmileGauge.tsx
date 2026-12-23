import { SMILE_THRESHOLD } from "@/lib/smile";

const RADIUS = 90;
/** A point on the dial, for a level from 0 (left) to 1 (right). */
const onDial = (level: number) => {
  const angle = Math.PI * (1 - level);
  return `${(110 + RADIUS * Math.cos(angle)).toFixed(1)} ${(110 - RADIUS * Math.sin(angle)).toFixed(1)}`;
};
const arc = (from: number, to: number) => `M${onDial(from)} A${RADIUS} ${RADIUS} 0 0 1 ${onDial(to)}`;

type Props = {
  smile: number;
  /** The smile has crossed the threshold in this trial. */
  isAlarmed: boolean;
};

/** The live smile reading. Decorative: an alarm is also announced in words. */
export function SmileGauge({ smile, isAlarmed }: Props) {
  const level = Math.min(1, Math.max(0, smile));
  return (
    <div className={isAlarmed ? "smile-gauge alarmed" : "smile-gauge"} aria-hidden="true">
      <p>
        <span>Smile</span>
        <span className="code">{level.toFixed(2)}</span>
      </p>
      <div>
        <svg viewBox="0 0 220 124">
          <path className="dial" d={arc(0, 1)} />
          <path className="red-zone" d={arc(SMILE_THRESHOLD, 1)} />
          {/* The outer group follows the reading, and the inner one overshoots when the alarm goes off. */}
          <g className="needle" style={{ transform: `rotate(${level * 180 - 90}deg)` }}>
            <g>
              <line x1="110" y1="110" x2="110" y2="34" />
            </g>
          </g>
          <circle cx="110" cy="110" r="8" />
        </svg>
        <div className="alarm">
          <i className="lamp" />
          <span>ALARM</span>
        </div>
      </div>
      <p className="meter-note">Red zone: smile threshold ({SMILE_THRESHOLD.toFixed(2)})</p>
    </div>
  );
}
