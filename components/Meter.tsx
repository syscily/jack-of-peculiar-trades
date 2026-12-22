/** A live bar. Decorative: the results are announced in words. */
export function Meter({ label, percent, tone }: { label: string; percent: number; tone: "laugh" | "smile" }) {
  return (
    <div className="meter-row" aria-hidden="true">
      <span>{label}</span>
      <div className="meter">
        <div className={`meter-fill ${tone}`} style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
      </div>
    </div>
  );
}
