"use client";

import { useEffect, useState } from "react";

/** The practice period of the last attempt the guild heard. */
export type Practice = {
  attemptId: string;
  /** When it ends, on this browser's clock (ms since epoch). */
  endsAt: number;
  summoned: boolean;
};

/** Counts down to the summons, then shows it. */
export function PracticeNotice({ practice }: { practice: Practice }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (practice.summoned) return;
    const timer = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(timer);
  }, [practice.summoned]);

  if (practice.summoned) {
    return (
      <section className="certificate notice" aria-labelledby="summons-heading" role="alert">
        <p className="eyebrow">Summons</p>
        <h2 id="summons-heading">You have not practiced</h2>
        <p>The guild has noticed. Please return to your trade at once, or whenever suits.</p>
      </section>
    );
  }

  const seconds = Math.max(0, Math.ceil((practice.endsAt - now) / 1000));
  return (
    <section className="panel practice" aria-labelledby="practice-heading">
      <h2 id="practice-heading">Practice period</h2>
      <p className="countdown" role="timer">
        {formatCountdown(seconds)}
      </p>
      <p>
        {seconds > 0
          ? "Submit another audible attempt in this trade before time runs out, or be summoned."
          : "Time is up. The guild is drawing up your summons…"}
      </p>
    </section>
  );
}

function formatCountdown(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
