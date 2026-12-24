import { useEffect, useRef, useState } from "react";
import { HALFTIME_MS, secondsLeft } from "@/lib/halftime";
import { prefersStill } from "@/lib/motion";
import { Digits } from "./Digits";

/** How long the lever takes to come down. */
const LEVER_MS = 250;

type Props = { wakeAt: string; onReady: () => void };

/** Counts down to the time schedule-retake wakes up. That run opens Trial 2, not this clock. */
export function Halftime({ wakeAt, onReady }: Props) {
  const [now, setNow] = useState(() => Date.now());
  const [isPulled, setIsPulled] = useState(false);
  const lever = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);

  // If the countdown opens Trial 2 while the lever is on its way down, there's nothing left to cancel.
  useEffect(() => () => clearTimeout(lever.current), []);

  function pull() {
    if (isPulled) return;
    setIsPulled(true);
    if (prefersStill()) onReady();
    else lever.current = setTimeout(onReady, LEVER_MS);
  }

  const seconds = secondsLeft(wakeAt, now);
  return (
    <div className="countdown">
      <div className="controls-row">
        <p className="halftime-count" role="timer">
          {seconds > 0 ? "Trial 2 begins in" : "Trial 2 begins now"}
          <span className="readout">
            <Digits value={`0:${String(seconds).padStart(2, "0")}`} motion="flip" />
          </span>
        </p>
        <button className={isPulled ? "lever down" : "lever"} type="button" onClick={pull}>
          <span className="slot" aria-hidden="true">
            <span className="knob" />
          </span>
          Begin trial now
        </button>
      </div>
      <div className="meter" aria-hidden="true">
        <div className="meter-fill" style={{ width: `${100 - (seconds * 100_000) / HALFTIME_MS}%` }} />
      </div>
      <p className="halftime-note">Sleep scheduled. Resumes if you reload.</p>
      <p className="halftime-note">The lever cancels the countdown. Your camera comes back on for Trial 2.</p>
    </div>
  );
}
