import { useEffect, useState } from "react";
import { secondsLeft } from "@/lib/halftime";

type Props = { wakeAt: string; speech?: string; onReady: () => void };

/** Counts down to the time schedule-retake wakes up. That run opens take 2, not this clock. */
export function Halftime({ wakeAt, speech, onReady }: Props) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);

  const seconds = secondsLeft(wakeAt, now);
  return (
    <div className="halftime">
      <p className="halftime-count" role="timer">
        {seconds > 0 ? `Take 2 begins in ${seconds}…` : "Take 2 begins now…"}
      </p>
      {speech && <p className="verdict">“{speech}”</p>}
      <button className="button" type="button" onClick={onReady}>
        I’m ready now
      </button>
      <p className="halftime-note">(cancels the countdown)</p>
    </div>
  );
}
