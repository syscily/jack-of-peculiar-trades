"use client";

import { useEffect, useRef, useState } from "react";
import { type Frame, measureLaugh, roomLoudness } from "@/lib/audio";
import { startAssessment, submitEvidence } from "@/lib/guild-api";
import { type Microphone, openMicrophone } from "@/lib/microphone";
import type { Laugh } from "@/lib/types";
import { Certificate } from "./Certificate";
import { Dismissal } from "./Dismissal";
import { LaughMeter } from "./LaughMeter";
import { UnderTheHood } from "./UnderTheHood";
import { useAssessmentProgress } from "./use-assessment-progress";

const TAKE_MS = 5000;
const PANEL_PATIENCE_MS = 45_000;

type Phase = "idle" | "opening" | "countdown" | "laughing" | "submitting" | "submitted";

export function Workshop() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [level, setLevel] = useState(-100);
  const [assessmentId, setAssessmentId] = useState<string | null>(null);
  const [laugh, setLaugh] = useState<Laugh | null>(null);
  const [error, setError] = useState<string | null>(null);
  const microphone = useRef<Microphone | null>(null);

  const progress = useAssessmentProgress(assessmentId);
  const assessment = progress?.assessment;
  const settled = assessment?.status === "issued" || assessment?.status === "dismissed";
  const panelIsWaiting = assessment?.status === "waiting";

  // Let go of the microphone if the apprentice leaves mid-laugh.
  useEffect(() => () => microphone.current?.close(), []);

  // Hand over the laugh once the panel is listening: an event sent earlier would be missed.
  useEffect(() => {
    if (phase !== "submitting" || !assessmentId || !laugh || !panelIsWaiting) return;
    submitEvidence(assessmentId, laugh)
      .then(() => setPhase("submitted"))
      .catch((problem: Error) => {
        setError(problem.message);
        setPhase("idle");
      });
  }, [phase, assessmentId, laugh, panelIsWaiting]);

  // If the panel goes quiet, let the apprentice try again instead of waiting forever.
  useEffect(() => {
    if (settled || (phase !== "submitting" && phase !== "submitted")) return;
    const timer = setTimeout(() => {
      setError("The panel has gone quiet. Please press Start again.");
      setPhase("idle");
    }, PANEL_PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [phase, settled]);

  async function start() {
    setPhase("opening");
    setError(null);
    setLaugh(null);
    setAssessmentId(null);
    try {
      const mic = await openMicrophone();
      microphone.current = mic;
      setAssessmentId(await startAssessment());

      const room: Frame[] = [];
      setPhase("countdown");
      for (const count of [3, 2, 1]) {
        setSecondsLeft(count);
        room.push(...(await mic.listen(1000)));
      }

      setPhase("laughing");
      const startedAt = Date.now();
      setSecondsLeft(TAKE_MS / 1000);
      const take = await mic.listen(TAKE_MS, (frame) => {
        setLevel(frame.rmsDb);
        setSecondsLeft(Math.max(1, Math.ceil((TAKE_MS - (Date.now() - startedAt)) / 1000)));
      });

      setLaugh(measureLaugh(take, TAKE_MS, roomLoudness(room)));
      setPhase("submitting");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong. Please press Start again.");
      setPhase("idle");
    } finally {
      microphone.current?.close();
      setLevel(-100);
    }
  }

  const canStart = phase === "idle" || settled;

  return (
    <>
      <section className="panel stage" aria-labelledby="stage-heading">
        <h2 id="stage-heading">Your assessment</h2>
        <p>Press Start, wait for the count, then laugh for five seconds. Do not smile.</p>

        {phase === "countdown" && <p className="big-number">{secondsLeft}</p>}
        {phase === "laughing" && <p className="big-number">Laugh. {secondsLeft}</p>}

        <LaughMeter db={level} active={phase === "laughing"} />

        <button className="button" type="button" onClick={start} disabled={!canStart}>
          {phase !== "idle" && settled ? "Be assessed again" : "Start"}
        </button>

        <p className="status" role="status">
          {settled ? "The panel has finished." : STATUS[phase]}
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <p className="privacy">Your microphone stays on your device. We only receive numbers.</p>
      </section>

      {assessment?.status === "issued" && <Certificate assessment={assessment} />}
      {assessment?.status === "dismissed" && <Dismissal reason={assessment.dismissal} />}

      <UnderTheHood progress={progress} />
    </>
  );
}

const STATUS: Record<Phase, string> = {
  idle: "The panel is ready when you are.",
  opening: "Waking the panel…",
  countdown: "Compose your face.",
  laughing: "The panel is listening.",
  submitting: "Handing your laugh to the panel…",
  submitted: "The panel is deliberating…",
};
