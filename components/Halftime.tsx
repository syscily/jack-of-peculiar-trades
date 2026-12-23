import { useEffect, useState } from "react";
import { HALFTIME_MS, secondsLeft } from "@/lib/halftime";

type Props = { wakeAt: string; tip?: string; onReady: () => void };

/** Counts down to the time schedule-retake wakes up. That run opens take 2, not this clock. */
export function Halftime({ wakeAt, tip, onReady }: Props) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);

  const seconds = secondsLeft(wakeAt, now);
  return (
    <div className="halftime">
      {tip && (
        <div className="technician">
          <h3>Technician’s note</h3>
          <p>{tip}</p>
        </div>
      )}
      <div className="countdown">
        <p className="halftime-count" role="timer">
          {seconds > 0 ? "Trial 2 begins in" : "Trial 2 begins now"}
          <span className="readout">0:{String(seconds).padStart(2, "0")}</span>
        </p>
        <div className="meter" aria-hidden="true">
          <div className="meter-fill" style={{ width: `${100 - (seconds * 100_000) / HALFTIME_MS}%` }} />
        </div>
        <button className="button" type="button" onClick={onReady}>
          Begin trial now
        </button>
        <p className="halftime-note">Cancels the countdown.</p>
        <p className="halftime-schedule code">Scheduled {new Date(wakeAt).toLocaleTimeString()}. Resumes if you reload.</p>
      </div>
    </div>
  );
}
