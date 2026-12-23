"use client";

import { useEffect, useRef, useState } from "react";
import type { Frame } from "@/lib/audio";
import { listenForLaughter, loadSoundModel } from "@/lib/ears";
import { loadFaceModel } from "@/lib/face";
import {
  reportLaugh,
  startAssessment,
  startRetakeEarly,
  submitAttempt,
  waitForPanel,
  watchLine,
} from "@/lib/guild-api";
import { readPractice, rememberTake } from "@/lib/practice";
import { wasReplaced } from "@/lib/progress";
import { letterGrade } from "@/lib/report-card";
import { describeProtocol } from "@/lib/protocol-copy";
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
import { IntakeDisplay } from "./IntakeDisplay";
import { Meter } from "./Meter";
import { ProtocolCard, Targets } from "./ProtocolCard";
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
  /** Why a rush couldn't be sent. Shown beside its button. */
  const [refusal, setRefusal] = useState<string | null>(null);
  /** The line in a rush, or null if this isn't one. */
  const [line, setLine] = useState<{ admitted: number | null; isIn: boolean } | null>(null);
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
  const missedTake2 = progress?.steps["wait-for-attempt"] === "timed out";
  const awaitsTake2 = canStart && Boolean(assessment?.wakeAt) && !attempt && !missedTake2;
  const offersTake2 = awaitsTake2 && Boolean(assessment?.take2);
  const isHalftime = awaitsTake2 && !assessment?.take2;
  const isComplete = canStart && assessment?.status === "issued" && (Boolean(attempt) || missedTake2);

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
      setError("The Review Board has gone quiet. Please begin again.");
      setPhase("idle");
    }, PANEL_PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [phase, settled]);

  function forgetLastSession() {
    setAssessmentId(null);
    setAdvice(null);
    sessionStorage.removeItem(CERTIFICATE_KEY);
  }

  async function record(nextTake: 1 | 2, rush = false) {
    if (!video.current) return;
    setPhase("opening");
    setTake(nextTake);
    setError(null);
    setEvidence(null);
    setRefusal(null);
    setLine(null);
    // A rush can be refused, so the last results stay until it's accepted.
    if (nextTake === 1 && !rush) forgetLastSession();
    let isRefused = rush;
    let newId: string | null = null;
    let stopReporting = async () => {};
    let stopWatching = () => {};
    try {
      const opened = await openSenses(video.current);
      senses.current = opened;
      if (nextTake === 1) {
        const started = await startAssessment(readPractice(), rush);
        if (rush) {
          isRefused = false;
          forgetLastSession();
          setLine({ admitted: null, isIn: false });
          stopWatching = watchLine(started.assessmentId, (admitted) => setLine({ admitted, isIn: false }));
          video.current?.closest("section")?.scrollIntoView(); // the button is at the bottom of the page
        }
        if (started.advice) {
          setAdvice(started.advice);
          setPhase("advised");
        }
        await waitForPanel(started, () => setPhase("in line"));
        stopWatching();
        if (rush) setLine((last) => last && { ...last, isIn: true });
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
      const show = isRefused ? setRefusal : setError;
      show(problem instanceof Error ? problem.message : "Something went wrong. Please begin again.");
      setPhase("idle");
    } finally {
      stopWatching();
      void stopReporting();
      senses.current?.close();
      setMoment(null);
    }
  }

  // The display stays up through 3, 2, 1, so there's time to read how it went.
  const isInLine = line !== null && !canStart && ["opening", "advised", "in line", "countdown"].includes(phase);
  const outcome = progress?.log?.find(({ primitive }) => primitive === "Throttling")?.line;
  const isWatching = phase === "countdown" || phase === "laughing";
  const secondsRecorded = TAKE_MS / 1000 - secondsLeft;
  const isReviewing = !canStart && (phase === "reviewing" || phase === "submitting" || phase === "submitted");

  const isSettling = take === 1 && isReviewing && progress?.steps["wait-for-evidence"] === "waiting" && !replaced;

  function startTake2Early() {
    if (!assessmentId) return;
    take2StartedFor.current = assessmentId;
    void startRetakeEarly(assessmentId).catch(() => {}); // if this gets lost, the countdown opens take 2 instead
    void record(2);
  }

  function statusLine() {
    if (isSettling) return "The Lab waits until you’ve finished laughing…";
    if (!canStart) return STATUS[phase];
    if (replaced) return "You started a newer session, so the Lab put this one away.";
    if (attempt) return "The Review Board has finished.";
    if (isHalftime) return "Trial 1 recorded. Next: Trial 2.";
    if (offersTake2) return "One trial remains.";
    if (missedTake2) return ABSENT;
    return take1IsOver ? "The Review Board has finished." : STATUS.idle;
  }

  const tally = progress?.listeners["tally-certificates"];
  const trial1Score = Math.round((assessment?.deadpanScore ?? 0) * 100);
  // Both trials' results come together, unless the countdown broke and there may be no Trial 2.
  const showsResults = isComplete || (canStart && progress?.listeners["schedule-retake"]?.status === "failed");
  const notice = error && (
    <p className="error" role="alert">
      <strong>Notice.</strong> {error}
    </p>
  );

  return (
    <>
      <section className={isComplete ? "stage complete" : "stage"} aria-labelledby="stage-heading">
        {!awaitsTake2 && (
          <div className="stage-head">
            <h2 id="stage-heading">Trial {take} of 2</h2>
            <p className="code">Protocol: laugh without smiling · {(TAKE_MS / 1000).toFixed(1)} seconds</p>
          </div>
        )}

        {!awaitsTake2 && take === 2 && (
          <div className="reminder">
            <p className="assignment">{describeProtocol(assignment).headline} Keep the corners of your mouth level.</p>
            {assignment && (
              <div className="card">
                <Targets assignment={assignment} />
              </div>
            )}
            {assessment?.take2 === "started early" && !attempt && (
              <p className="halftime-note">Countdown cancelled: you were ready.</p>
            )}
          </div>
        )}

        {awaitsTake2 && (
          <div className="between-trials">
            <p className="code">Trial 1 recorded · {smiled ? "Smile detected" : "Face held"} · Next: Trial 2</p>
            <div className="protocol">
              <ProtocolCard assignment={assignment} tip={isHalftime ? assessment?.tip : undefined} />
              {isHalftime && assessment?.wakeAt ? (
                <Halftime wakeAt={assessment.wakeAt} onReady={startTake2Early} />
              ) : (
                <div className="countdown">
                  <h3>One trial remains.</h3>
                  <button className="button" type="button" onClick={() => record(2)}>
                    Begin Trial 2
                  </button>
                  {notice}
                </div>
              )}
            </div>
            <div className="trial-1-summary">
              <p>
                <strong>Trial 1</strong>
                <span>
                  Classification <strong>{letterGrade(trial1Score)}</strong> <span className="readout">{trial1Score}/100</span>
                </span>
                <span className="quiet">Full results after Trial 2.</span>
              </p>
              <button className="text-button" type="button" onClick={() => record(1)}>
                Start over with a new session
              </button>
            </div>
          </div>
        )}

        <div className={awaitsTake2 ? "bench at-rest" : "bench"}>
          <div className="camera">
            {phase === "advised" && advice && <Advice lines={advice} />}
            <div className="viewport">
              <video ref={video} className="mirror" muted playsInline hidden={!isWatching} aria-label="Your own face" />
              {canStart && <p className="code">Camera off</p>}
              {phase === "countdown" && <p className="big-number">{secondsLeft}</p>}
              {phase === "laughing" && (
                <>
                  <p className="recording" aria-hidden="true">
                    REC 00:0{secondsRecorded} / 00:0{TAKE_MS / 1000}
                  </p>
                  <p className="big-number">Laugh. {secondsLeft}</p>
                  <div className="recorded" aria-hidden="true">
                    <div style={{ width: `${(secondsRecorded * 100_000) / TAKE_MS}%` }} />
                  </div>
                </>
              )}
              {isWatching && moment && (
                <p className="face-lock" aria-hidden="true">
                  FACE LOCK: {moment.smile === null ? "NONE" : "OK"}
                </p>
              )}
              {isReviewing && <p className="big-number reviewing">Hm.</p>}
            </div>
            <p className="privacy">Audio and video stay on this device. Only measurements are transmitted.</p>
          </div>

          <div className="controls">
            <div className="card readings">
              <h3>Live readings</h3>
              <Meter label="Laughter" tone="laugh" percent={moment ? (moment.frame.rmsDb + 60) * 2 : 0} />
              <Meter label="Smile" tone="smile" percent={(moment?.smile ?? 0) * 100} threshold={SMILE_THRESHOLD} />
            </div>
            {isInLine && line && <IntakeDisplay {...line} outcome={outcome} />}
            {take === 1 && !isInLine && (
              <div className="card instructions">
                <h3>Instructions</h3>
                <p>
                  Laugh for five seconds. Keep the corners of your mouth level. The Lab measures laughter, not joy.
                </p>
              </div>
            )}

            <div className="buttons">
              <button
                className={phase === "laughing" ? "button recording-now" : "button"}
                type="button"
                onClick={() => record(1)}
                disabled={!canStart}
              >
                {phase === "laughing" ? "Recording… hold the face" : take1IsOver ? "Begin a new session" : "Begin Trial 1"}
              </button>
            </div>

            <p className="status" role="status">
              {isWatching && moment?.smile === null ? "The Lab can’t see your face." : statusLine()}
            </p>
            {!awaitsTake2 && notice}
          </div>
        </div>
      </section>

      {assessment?.status === "issued" && showsResults && (
        <Certificate
          assessment={assessment}
          progressReport={progress?.listeners["record-progress"]}
          restart={
            isComplete && (
              <button className="button" type="button" onClick={() => record(1)}>
                Begin a new session
              </button>
            )
          }
        >
          {(attempt || missedTake2) && (
            <AssignmentReport
              assignment={assignment}
              attempt={attempt}
              message={ABSENT}
              tip={assessment.tip}
            />
          )}
        </Certificate>
      )}
      {assessment?.status === "dismissed" && <Dismissal reason={assessment.dismissal} />}

      <UnderTheHood
        progress={progress}
        onRush={canStart && !awaitsTake2 ? () => record(1, true) : undefined}
        refusal={refusal}
      />
      {isComplete && tally?.status === "done" && (
        <p className="lab-records">
          LAB RECORDS · Trials conducted: {tally.laughs} · Straight faces recorded: {tally.straightFaces} · Updated with
          your session
        </p>
      )}
    </>
  );
}

const ABSENT = "The Lab notes your absence.";

const STATUS: Record<Phase, string> = {
  idle: "The Lab is ready when you are.",
  opening: "Preparing the instruments…",
  advised: "You smiled last time, so the Lab is recalibrating.",
  "in line": "The lab is at capacity. Please remain in the waiting area.",
  countdown: "Compose your face.",
  laughing: "The Lab is watching, and listening.",
  reviewing: "The Review Board is deliberating…",
  submitting: "The Review Board is deliberating…",
  submitted: "The Review Board is deliberating…",
};
