"use client";

import { useEffect, useRef, useState } from "react";
import { Certificate } from "@/components/Certificate";
import { FailureNotice } from "@/components/FailureNotice";
import { LevelMeter } from "@/components/LevelMeter";
import { type Practice, PracticeNotice } from "@/components/PracticeNotice";
import { UnderTheHood } from "@/components/UnderTheHood";
import type { AttemptStatusResponse } from "@/lib/api-types";
import { getApprenticeId } from "@/lib/apprentice";
import { extractFeatures } from "@/lib/audio";
import { MicrophoneError, type Recording, startRecording } from "@/lib/recorder";
import type { Trade } from "@/lib/trades";
import type { Features } from "@/lib/types";

const MIN_SECONDS = 2;
const MAX_SECONDS = 6;
const POLL_MS = 700;
const GIVE_UP_MS = 90_000;

type Phase =
  | { name: "idle" }
  | { name: "recording"; startedAt: number }
  | { name: "measuring" }
  | { name: "recorded"; features: Features }
  | { name: "submitting"; features: Features }
  | { name: "assessing"; attemptId: string; features: Features };

export function Workshop({ trade, demoMode }: { trade: Trade; demoMode: boolean }) {
  const [phase, setPhase] = useState<Phase>({ name: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState(-100);
  const [elapsed, setElapsed] = useState(0);
  const [flakyCoach, setFlakyCoach] = useState(false);
  const [status, setStatus] = useState<AttemptStatusResponse | null>(null);
  // Kept across recordings and silent attempts: only an audible attempt ends a practice period.
  const [practice, setPractice] = useState<Practice | null>(null);
  const recording = useRef<Recording | null>(null);

  // Clock for the recording window: Stop unlocks at 2 s, and we stop for you at 6 s.
  useEffect(() => {
    if (phase.name !== "recording") return;
    const timer = setInterval(() => {
      const seconds = (Date.now() - phase.startedAt) / 1000;
      setElapsed(seconds);
      if (seconds >= MAX_SECONDS) void stop();
    }, 100);
    return () => clearInterval(timer);
  }, [phase]);

  // While the guild deliberates, ask how it's going every 700 ms.
  useEffect(() => {
    if (phase.name !== "assessing") return;
    const startedAt = Date.now();
    let cancelled = false;

    const timer = setInterval(async () => {
      const res = await fetch(`/api/attempts/${phase.attemptId}`, { cache: "no-store" }).catch(() => null);
      if (cancelled || !res?.ok) return;
      const next = (await res.json()) as AttemptStatusResponse;
      setStatus(next);
      if (next.attempt) setPractice((current) => practiceFor(next, phase.attemptId, current));
      if (next.attempt?.practiceEndsAt || next.failure || Date.now() - startedAt > GIVE_UP_MS) clearInterval(timer);
    }, POLL_MS);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [phase]);

  // Once the practice period should be over, ask whether the summons has been filed.
  useEffect(() => {
    if (!practice || practice.summoned) return;
    const { attemptId, endsAt } = practice;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    const check = async () => {
      const res = await fetch(`/api/attempts/${attemptId}`, { cache: "no-store" }).catch(() => null);
      const next = res?.ok ? ((await res.json()) as AttemptStatusResponse) : null;
      if (cancelled) return;
      if (next?.attempt?.summonedAt) {
        setPractice({ attemptId, endsAt, summoned: true });
        // Refresh the panels too, if they still show this attempt.
        setStatus((current) => (current?.attempt?.id === attemptId ? next : current));
      } else if (Date.now() - endsAt < GIVE_UP_MS) {
        timer = setTimeout(check, POLL_MS);
      }
    };
    timer = setTimeout(check, Math.max(0, endsAt - Date.now()));

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [practice]);

  // Let go of the microphone if the apprentice leaves mid-take.
  useEffect(() => () => recording.current?.cancel(), []);

  async function record() {
    setError(null);
    setStatus(null);
    setElapsed(0);
    try {
      recording.current = await startRecording(setLevel);
      setPhase({ name: "recording", startedAt: Date.now() });
    } catch (e) {
      setError(e instanceof MicrophoneError ? e.message : "The microphone wouldn't start. Try again.");
      setPhase({ name: "idle" });
    }
  }

  async function stop() {
    const current = recording.current;
    if (!current) return;
    recording.current = null;
    setPhase({ name: "measuring" });
    setLevel(-100);
    try {
      const { samples, sampleRate } = await current.stop();
      setPhase({ name: "recorded", features: extractFeatures(samples, sampleRate) });
    } catch {
      setError("The guild couldn't make sense of that recording. Please try once more.");
      setPhase({ name: "idle" });
    }
  }

  async function submit(features: Features) {
    setError(null);
    setPhase({ name: "submitting", features });
    const res = await fetch("/api/attempts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ apprenticeId: getApprenticeId(), trade: trade.slug, features, flakyCoach }),
    }).catch(() => null);

    if (!res?.ok) {
      setError("The guild's door is stuck. Your attempt was not submitted; please try again.");
      setPhase({ name: "recorded", features });
      return;
    }
    const { attemptId } = (await res.json()) as { attemptId: string };
    setPhase({ name: "assessing", attemptId, features });
  }

  async function respond(attemptId: string, response: "accepted" | "contested") {
    setError(null);
    const res = await fetch(`/api/attempts/${attemptId}/response`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ apprenticeId: getApprenticeId(), response }),
    }).catch(() => null);
    if (!res?.ok) setError("The guild didn't receive your response. Please try again.");
    return Boolean(res?.ok);
  }

  const busy = phase.name === "recording" || phase.name === "measuring" || phase.name === "submitting";
  const assessed = Boolean(status?.attempt?.rank);
  const failed = Boolean(status?.failure);

  return (
    <>
      <section className="panel" aria-labelledby="record-heading">
        <h2 id="record-heading">Your attempt</h2>
        <p>
          Press record, perform the trade once, then stop. Takes run {MIN_SECONDS} to {MAX_SECONDS} seconds. Only the
          measurements are sent to the guild, never the sound.
        </p>

        <LevelMeter db={level} active={phase.name === "recording"} />

        <div className="controls">
          {phase.name === "recording" ? (
            <button className="button" type="button" onClick={stop} disabled={elapsed < MIN_SECONDS}>
              Stop ({elapsed.toFixed(1)} s)
            </button>
          ) : (
            <button className="button secondary" type="button" onClick={record} disabled={busy}>
              {phase.name === "idle" ? "Record" : "Record again"}
            </button>
          )}

          {(phase.name === "recorded" || phase.name === "submitting") && (
            <button
              className="button"
              type="button"
              onClick={() => submit(phase.features)}
              disabled={phase.name === "submitting"}
            >
              Submit for assessment
            </button>
          )}
        </div>

        <p className="status" role="status" aria-live="polite">
          {statusLine(phase, elapsed, assessed, failed)}
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        {demoMode && (
          <label className="demo-toggle">
            <input type="checkbox" checked={flakyCoach} onChange={(e) => setFlakyCoach(e.target.checked)} />
            Flaky coach (demo): the coach fails twice before writing their note.
          </label>
        )}
      </section>

      {practice && <PracticeNotice practice={practice} />}

      {phase.name === "assessing" && (
        <>
          {status?.failure && <FailureNotice failure={status.failure} />}
          {status?.attempt && !status.failure && (
            <Certificate
              trade={trade}
              attempt={status.attempt}
              onRespond={(response) => respond(phase.attemptId, response)}
            />
          )}
          <UnderTheHood status={status} />
        </>
      )}
    </>
  );
}

/** The practice period to show, given the latest news of an attempt the guild has heard. */
function practiceFor(
  { attempt, now }: AttemptStatusResponse,
  attemptId: string,
  current: Practice | null,
): Practice | null {
  if (current?.attemptId === attemptId) return current;
  if (!attempt?.practiceEndsAt) return null; // heard, so the previous practice period is over
  const msLeft = Date.parse(attempt.practiceEndsAt) - Date.parse(now);
  return { attemptId, endsAt: Date.now() + msLeft, summoned: Boolean(attempt.summonedAt) };
}

function statusLine(phase: Phase, elapsed: number, assessed: boolean, failed: boolean): string {
  switch (phase.name) {
    case "idle":
      return "Ready when you are.";
    case "recording":
      return elapsed < MIN_SECONDS ? "Recording. Keep going a moment…" : "Recording. Stop whenever you're done.";
    case "measuring":
      return "Measuring…";
    case "recorded":
      return "Take recorded. Submit it, or record again.";
    case "submitting":
      return "Submitting to the guild…";
    case "assessing":
      if (failed) return "The guild could not assess this attempt.";
      return assessed ? "Assessment complete." : "The guild is assessing your attempt…";
  }
}
