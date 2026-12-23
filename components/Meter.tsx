type Props = { label: string; percent: number; tone: "laugh" | "smile"; threshold?: number };

/** A live bar. Decorative: the results are announced in words. */
export function Meter({ label, percent, tone, threshold }: Props) {
  const level = Math.min(100, Math.max(0, percent));
  return (
    <div className="meter-row" aria-hidden="true">
      <span>{label}</span>
      <span className="code">{(level / 100).toFixed(2)}</span>
      <div className="meter">
        <div className={`meter-fill ${tone}`} style={{ width: `${level}%` }} />
        {threshold !== undefined && <div className="meter-threshold" style={{ left: `${threshold * 100}%` }} />}
      </div>
      {threshold !== undefined && <span className="meter-note">Red line: smile threshold ({threshold.toFixed(2)})</span>}
    </div>
  );
}
