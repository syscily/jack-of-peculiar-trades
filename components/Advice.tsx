import { useEffect, useState } from "react";
import { adviceAt } from "@/lib/advice";

/** Shown while seat-apprentice's priority holds the run back. The run opens the assessment, not this clock. */
export function Advice({ lines }: { lines: string[] }) {
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);

  const { shown, secondsLeft } = adviceAt(lines, now - startedAt);
  return (
    <div className="calibration">
      <h3>Calibration period</h3>
      <p className="readout" role="timer">
        {secondsLeft}
      </p>
      <div aria-live="polite">
        {shown.map((line) => (
          <p key={line} className="advice">
            {line}
          </p>
        ))}
      </div>
      {secondsLeft === 0 && <p className="halftime-note">The Review Board is taking its seat…</p>}
    </div>
  );
}
