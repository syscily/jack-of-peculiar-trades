/** Shows how loud the laugh is right now. Decorative: the result is announced in words. */
export function LaughMeter({ db, active }: { db: number; active: boolean }) {
  const percent = active ? Math.min(100, Math.max(0, ((db + 60) / 50) * 100)) : 0;
  return (
    <div className="meter-row" aria-hidden="true">
      <span>Laugh</span>
      <div className="meter">
        <div className="meter-fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
