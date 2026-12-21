/** A live input-level bar: -60 dB is empty, 0 dB is full. */
export function LevelMeter({ db, active }: { db: number; active: boolean }) {
  const percent = Math.round(Math.min(1, Math.max(0, (db + 60) / 60)) * 100);
  return (
    <div
      className="meter"
      role="meter"
      aria-label="Microphone level"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={active ? percent : 0}
    >
      <div className="meter-fill" style={{ width: `${active ? percent : 0}%` }} />
    </div>
  );
}
