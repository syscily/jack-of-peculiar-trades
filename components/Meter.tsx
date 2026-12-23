type Props = { label: string; percent: number; tone: "laugh" };

/** A live bar. Decorative: the results are announced in words. */
export function Meter({ label, percent, tone }: Props) {
  const level = Math.min(100, Math.max(0, percent));
  return (
    <div className="meter-row" aria-hidden="true">
      <span>{label}</span>
      <span className="code">{(level / 100).toFixed(2)}</span>
      <div className="meter">
        <div className={`meter-fill ${tone}`} style={{ width: `${level}%` }} />
      </div>
    </div>
  );
}
