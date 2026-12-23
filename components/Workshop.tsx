"use client";

import { useEffect, useRef, useState } from "react";
import type { Frame } from "@/lib/audio";
import { listenForLaughter, loadSoundModel } from "@/lib/ears";
import { loadFaceModel } from "@/lib/face";
import { directionOf, inUnits } from "@/lib/assignment";
import { reportLaugh, startAssessment, startRetakeEarly, submitAttempt, waitForPanel } from "@/lib/guild-api";
import { readPractice, rememberTake } from "@/lib/practice";
import { wasReplaced } from "@/lib/progress";
import { finalReport, reportEverySecond, reportSoFar } from "@/lib/reports";
import { TAKE_MS } from "@/lib/scoring";
import { type Moment, openSenses, type Senses, type Take } from "@/lib/senses";
import { SMILE_THRESHOLD } from "@/lib/smile";
import type { LaughReport } from "@/lib/types";
import { Advice } from "./Advice";
import { AssignmentReport } from "./AssignmentReport";
import { Certificate } from "./Certificate";
import { Dismissal } from "./Dismissal";
import { Halftime } from "./Halftime";
import { Meter } from "./Meter";
import { UnderTheHood } from "./UnderTheHood";
import { useAssessmentProgress } from "./use-assessment-progress";

const PANEL_PATIENCE_MS = 45_000;

/** Remembered for this tab, so a refresh at halftime picks up where it left off. */
const CERTIFICATE_KEY = "jack.lastCertificate";

type Phase = "idle" | "opening" | "advised" | "in line" | "countdown" | "laughing" | "reviewing" | "submitting" | "submitted";

export function Workshop() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [take, setTake] = useState<1 | 2>(1);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [moment, setMoment] = useState<Moment | null>(null);
  const [assessmentId, setAssessmentId] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<LaughReport | null>(null);
  const [advice, setAdvice] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const senses = useRef<Senses | null>(null);
  const take2StartedFor = useRef<string | null>(null);

  const progress = useAssessmentProgress(assessmentId);
  const assessment = progress?.assessment;
  const assignment = assessment?.assignment;
  const attempt = assessment?.attempt;
  const take1IsOver = assessment?.status === "issued" || assessment?.status === "dismissed";
  const replaced = wasReplaced(assessment);
  const settled = take === 1 ? take1IsOver || replaced : Boolean(attempt);
  const readyForEvidence = take === 2 || (assessment?.status === "waiting" && !replaced);

  const canStart = phase === "idle" || (settled && (phase === "submitting" || phase === "submitted"));
  const awaitsTake2 = canStart && Boolean(assessment?.wakeAt) && !attempt && progress?.steps["wait-for-attempt"] !== "timed out";
  const offersTake2 = awaitsTake2 && Boolean(assessment?.take2);
  const isHalftime = awaitsTake2 && !assessment?.take2;

  // Fetch the models while the apprentice reads the page. The face goes first: it's needed sooner.
  useEffect(() => {
    const ignore = () => {}; // whichever fails is tried again when it's needed
    void loadFaceModel().catch(ignore).then(loadSoundModel).catch(ignore);
  }, []);

  useEffect(() => setAssessmentId(sessionStorage.getItem(CERTIFICATE_KEY)), []);
  useEffect(() => {
    if (assessmentId && assessment?.status === "issued") sessionStorage.setItem(CERTIFICATE_KEY, assessmentId);
  }, [assessmentId, assessment?.status]);

  // Remember how the latest take went. It decides how the next assessment starts.
  const smiled = attempt ? attempt.smiledAtMs !== null : (assessment?.maxSmile ?? 0) >= SMILE_THRESHOLD;
  const finishedTake = assessment?.status === "issued" ? `${assessmentId}:${attempt ? 2 : 1}` : null;
  useEffect(() => {
    if (finishedTake) rememberTake(finishedTake, smiled);
  }, [finishedTake, smiled]);

  // Start take 2 when it opens, but only for someone who is here: browsers want a click before they allow sound.
  useEffect(() => {
    if (!offersTake2) return;
    const start = () => {
      if (take2StartedFor.current === assessmentId || document.hidden || !navigator.userActivation?.hasBeenActive) return;
      take2StartedFor.current = assessmentId;
      video.current?.closest("section")?.scrollIntoView(); // they may be reading the certificate below
      void record(2);
    };
    start();
    document.addEventListener("visibilitychange", start); // or when they come back from another tab
    return () => document.removeEventListener("visibilitychange", start);
  }, [offersTake2, assessmentId]);

  // Let go of the camera and microphone if the apprentice leaves mid-laugh.
  useEffect(() => () => senses.current?.close(), []);

  // Hand over the evidence once the panel is listening: an event sent earlier would be missed.
  useEffect(() => {
    if (phase !== "submitting" || !assessmentId || !evidence || !readyForEvidence) return;
    const submit = take === 1 ? reportLaugh : submitAttempt;
    submit(assessmentId, evidence)
      .then(() => setPhase("submitted"))
      .catch((problem: Error) => {
        setError(problem.message);
        setPhase("idle");
      });
  }, [phase, take, assessmentId, evidence, readyForEvidence]);

  // If the panel goes quiet, let the apprentice try again instead of waiting forever.
  useEffect(() => {
    if (settled || (phase !== "submitting" && phase !== "submitted")) return;
    const timer = setTimeout(() => {
      setError("The panel has gone quiet. Please press Start again.");
      setPhase("idle");
    }, PANEL_PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [phase, settled]);

  async function record(nextTake: 1 | 2) {
    if (!video.current) return;
    setPhase("opening");
    setTake(nextTake);
    setError(null);
    setEvidence(null);
    if (nextTake === 1) {
      setAssessmentId(null);
      setAdvice(null);
      sessionStorage.removeItem(CERTIFICATE_KEY);
    }
    let newId: string | null = null;
    let stopReporting = async () => {};
    try {
      const opened = await openSenses(video.current);
      senses.current = opened;
      if (nextTake === 1) {
        const started = await startAssessment(readPractice());
        if (started.advice) {
          setAdvice(started.advice);
          setPhase("advised");
        }
        await waitForPanel(started, () => setPhase("in line"));
        newId = started.assessmentId;
        setAssessmentId(newId);
      }

      const room: Frame[] = [];
      setPhase("countdown");
      for (const count of [3, 2, 1]) {
        setSecondsLeft(count);
        room.push(...(await opened.observe(1000, setMoment)).frames);
      }

      setPhase("laughing");
      setSecondsLeft(TAKE_MS / 1000);
      const startedAt = Date.now();
      const stopRecording = opened.recordSound();
      let soFar: Take = { frames: [], smileTimeline: [] };
      const reportingOn = newId;
      if (reportingOn) {
        // Carries on while the sound is classified, or that pause could pass for the end of the laugh.
        stopReporting = reportEverySecond(() =>
          reportLaugh(reportingOn, reportSoFar(soFar, room, Date.now() - startedAt)),
        );
      }
      const wholeTake = await opened.observe(TAKE_MS, (now, takeSoFar) => {
        soFar = takeSoFar;
        setMoment(now);
        setSecondsLeft(Math.max(1, Math.ceil((TAKE_MS - (Date.now() - startedAt)) / 1000)));
      });

      setPhase("reviewing");
      const recording = await stopRecording();
      opened.close();
      setMoment(null);
      const hearing = await listenForLaughter(recording);

      await stopReporting();
      setEvidence(finalReport(wholeTake, room, hearing));
      setPhase("submitting");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong. Please press Start again.");
      setPhase("idle");
    } finally {
      void stopReporting();
      senses.current?.close();
      setMoment(null);
    }
  }

  const isWatching = phase === "countdown" || phase === "laughing";
  const isReviewing = !canStart && (phase === "reviewing" || phase === "submitting" || phase === "submitted");

  const isReporting = take === 1 && (phase === "laughing" || isReviewing);
  const isSettling = take === 1 && isReviewing && progress?.steps["wait-for-evidence"] === "waiting" && !replaced;

  function startTake2Early() {
    if (!assessmentId) return;
    take2StartedFor.current = assessmentId;
    void startRetakeEarly(assessmentId).catch(() => {}); // if this gets lost, the countdown opens take 2 instead
    void record(2);
  }

  function statusLine() {
    if (isSettling) return "The panel waits until you’ve finished laughing…";
    if (!canStart) return STATUS[phase];
    if (replaced) return "You started a newer assessment, so the panel put this one away.";
    if (attempt) return "The panel has finished.";
    if (isHalftime) return "Your certificate is below. When the countdown ends, your camera comes back on.";
    if (offersTake2) return "Your certificate is below. The guild has one assignment for you.";
    if (progress?.steps["wait-for-attempt"] === "timed out") return "The guild notes your absence.";
    return take1IsOver ? "The panel has finished." : STATUS.idle;
  }

  return (
    <>
      <section className="panel stage" aria-labelledby="stage-heading">
        <h2 id="stage-heading">Your assessment</h2>
        {assignment && (take === 2 || awaitsTake2) ? (
          <>
            <p className="assignment">Now laugh {directionOf(assignment)}. Still don’t smile.</p>
            <p>
              Take 1 was {inUnits(assignment.trait, assignment.before)}. Aim for{" "}
              {inUnits(assignment.trait, assignment.target)}.
            </p>
            {isHalftime && assessment?.wakeAt && (
              <Halftime wakeAt={assessment.wakeAt} speech={assessment.speech} onReady={startTake2Early} />
            )}
            {assessment?.take2 === "started early" && !attempt && (
              <p className="halftime-note">Countdown cancelled: you were ready.</p>
            )}
          </>
        ) : (
          <p>Press Start, wait for the count, then laugh for five seconds. Do not smile.</p>
        )}

        {phase === "advised" && advice && <Advice lines={advice} />}
        {phase === "countdown" && <p className="big-number">{secondsLeft}</p>}
        {phase === "laughing" && <p className="big-number">Laugh. {secondsLeft}</p>}

        {isReviewing && <p className="big-number reviewing">Hm.</p>}

        <video ref={video} className="mirror" muted playsInline hidden={!isWatching} aria-label="Your own face" />
        <Meter label="Laugh" tone="laugh" percent={moment ? (moment.frame.rmsDb + 60) * 2 : 0} />
        <Meter label="Smile" tone="smile" percent={(moment?.smile ?? 0) * 100} />

        <div className="buttons">
          {offersTake2 && (
            <button className="button" type="button" onClick={() => record(2)}>
              Start take 2
            </button>
          )}
          <button
            className={awaitsTake2 ? "button quiet" : "button"}
            type="button"
            onClick={() => record(1)}
            disabled={!canStart}
          >
            {take1IsOver ? "Be assessed again" : "Start"}
          </button>
        </div>

        <p className="status" role="status">
          {isWatching && moment?.smile === null ? "The panel can’t see your face." : statusLine()}
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <p className="privacy">Your camera and microphone stay on your device. We only receive measurements.</p>
      </section>

      {assignment && attempt && <AssignmentReport assignment={assignment} attempt={attempt} />}
      {assessment?.status === "issued" && (
        <Certificate assessment={assessment} progressReport={progress?.listeners["record-progress"]} />
      )}
      {assessment?.status === "dismissed" && <Dismissal reason={assessment.dismissal} />}

      <UnderTheHood progress={progress} isReporting={isReporting} advice={advice} />
    </>
  );
}

const STATUS: Record<Phase, string> = {
  idle: "The panel is ready when you are.",
  opening: "Waking the panel…",
  advised: "You smiled last time, so take a moment.",
  "in line": "The panel is at capacity. You’re in line.",
  countdown: "Compose your face.",
  laughing: "The panel is watching, and listening.",
  reviewing: "The panel is reviewing…",
  submitting: "The panel is reviewing…",
  submitted: "The panel is reviewing…",
};
