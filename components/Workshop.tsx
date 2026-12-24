"use client";

import { useEffect, useRef, useState } from "react";
import { type Frame, roomLoudness } from "@/lib/audio";
import type { Ears, Instrument } from "@/lib/boot";
import { buzz } from "@/lib/buzz";
import { listenForLaughter, loadSoundModel, warnIfStillLoading } from "@/lib/ears";
import { type Face, loadFaceModel } from "@/lib/face";
import {
  reportLaugh,
  startAssessment,
  startRetakeEarly,
  submitAttempt,
  waitForPanel,
  watchLine,
} from "@/lib/guild-api";
import { levelOf, type LiveSigns, liveSigns, placeFace } from "@/lib/live-signs";
import { isAtRest, mayRecord, type Phase } from "@/lib/phase";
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
import { BootPanel } from "./BootPanel";
import { CameraReadouts } from "./CameraReadouts";
import { Certificate } from "./Certificate";
import { Dismissal } from "./Dismissal";
import { Halftime } from "./Halftime";
import { IntakeDisplay } from "./IntakeDisplay";
import { LabRecords } from "./LabRecords";
import { Meter } from "./Meter";
import { NoEars } from "./NoEars";
import { ProtocolCard, Targets } from "./ProtocolCard";
import { Rejection } from "./Rejection";
import { SampleIntake } from "./SampleIntake";
import { SmileGauge } from "./SmileGauge";
import { Specimens } from "./Specimens";
import { UnderTheHood } from "./UnderTheHood";
import { useArrived } from "./use-arrived";
import { useAssessmentProgress } from "./use-assessment-progress";
import { useDeviceAccess } from "./use-device-access";
import { useLabRecords } from "./use-lab-records";

const PANEL_PATIENCE_MS = 45_000;

/** Remembered for this tab, so a refresh during the countdown picks up where it left off. */
const CERTIFICATE_KEY = "jack.lastCertificate";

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
  /** The rush button is far below the notices, so the page has to go up to this one. */
  const [isFarFromNotice, setIsFarFromNotice] = useState(false);
  /** The line in a rush, or null if this isn't one. */
  const [line, setLine] = useState<{ admitted: number | null; isIn: boolean } | null>(null);
  /** The session this page found when it loaded, if any. */
  const [restoredId, setRestoredId] = useState<string | null>(null);
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [ears, setEars] = useState<Ears>("loading");
  /** What's drawn over the camera while it records. */
  const [live, setLive] = useState<{ signs: LiveSigns; face: Face | null; panelWidth: number } | null>(null);
  /** The smile has crossed its threshold in this trial. */
  const [isAlarmed, setIsAlarmed] = useState(false);
  /** How many of Trial 1's reports have been sent and taken in. */
  const [samples, setSamples] = useState(0);
  /** How many of Trial 2's rejections were in the log before this try at it. */
  const [oldRejections, setOldRejections] = useState(0);
  const access = useDeviceAccess();
  const video = useRef<HTMLVideoElement>(null);
  const senses = useRef<Senses | null>(null);
  const take2StartedFor = useRef<string | null>(null);
  const buzzedFor = useRef<string | null>(null);
  const [isShowingSpecimens, setIsShowingSpecimens] = useState(false);
  const specimensAreOpen = useRef(false); // for a trial that starts by itself, which can't see the latest state
  const specimensButton = useRef<HTMLButtonElement>(null);
  const status = useRef<HTMLParagraphElement>(null);

  const progress = useAssessmentProgress(assessmentId);
  const assessment = progress?.assessment;
  const assignment = assessment?.assignment;
  const attempt = assessment?.attempt;
  const take1IsOver = assessment?.status === "issued" || assessment?.status === "dismissed";
  const replaced = wasReplaced(assessment);
  // Another function starts the countdown, a moment after the results. Until it does, or can't, the session isn't between trials.
  const isPreparingTake2 =
    assessment?.status === "issued" && !assessment.wakeAt && progress?.listeners["schedule-retake"]?.status !== "failed";
  const settled = take === 1 ? (take1IsOver && !isPreparingTake2) || replaced : Boolean(attempt);
  const readyForEvidence = take === 2 || (assessment?.status === "waiting" && !replaced);

  const canStart = isAtRest(phase, settled);
  const missedTake2 = progress?.steps["wait-for-attempt"] === "timed out";
  const awaitsTake2 = canStart && Boolean(assessment?.wakeAt) && !attempt && !missedTake2;
  const offersTake2 = awaitsTake2 && Boolean(assessment?.take2);
  const isHalftime = awaitsTake2 && !assessment?.take2;
  const isComplete = canStart && assessment?.status === "issued" && (Boolean(attempt) || missedTake2);

  // Trial 2 can be repeated, so a rejection doesn't end the session. The log is where reject-attempt says it failed fast.
  const rejections = (progress?.log ?? []).filter(({ detail }) => detail.startsWith("reject-attempt"));
  const trial2Rejection = canStart && take === 2 && error && rejections.length > oldRejections ? error : null;

  // Fetch the models while the trainee reads the page. The face goes first: it's needed sooner.
  useEffect(() => {
    const ignore = () => {}; // whichever fails is tried again when it's needed
    void loadFaceModel()
      .catch(ignore)
      .then(loadSoundModel)
      .then(() => setEars("ready"))
      .catch(() => setEars("unavailable"));
  }, []);

  useEffect(() => {
    const id = sessionStorage.getItem(CERTIFICATE_KEY);
    setAssessmentId(id);
    setRestoredId(id);
  }, []);
  useEffect(() => {
    if (assessmentId && assessment?.status === "issued") sessionStorage.setItem(CERTIFICATE_KEY, assessmentId);
  }, [assessmentId, assessment?.status]);

  // Remember how the latest take went. It decides how the next assessment starts.
  const smiled = attempt ? attempt.smiledAtMs !== null : (assessment?.maxSmile ?? 0) >= SMILE_THRESHOLD;
  const finishedTake = assessment?.status === "issued" ? `${assessmentId}:${attempt ? 2 : 1}` : null;
  useEffect(() => {
    if (finishedTake) rememberTake(finishedTake, smiled);
  }, [finishedTake, smiled]);

  // Start Trial 2 when it opens, but only for someone who is here: browsers want a click before they allow sound.
  useEffect(() => {
    if (!offersTake2) return;
    const start = () => {
      if (take2StartedFor.current === assessmentId || document.hidden || !navigator.userActivation?.hasBeenActive) return;
      if (specimensAreOpen.current) return; // they'll find its button when they close it
      take2StartedFor.current = assessmentId;
      video.current?.closest("section")?.scrollIntoView(); // they may be reading the Results below
      void record(2);
    };
    start();
    document.addEventListener("visibilitychange", start); // or when they come back from another tab
    return () => document.removeEventListener("visibilitychange", start);
  }, [offersTake2, assessmentId]);

  // Let go of the camera and microphone if the trainee leaves mid-laugh.
  useEffect(() => () => senses.current?.close(), []);

  // The button that starts a trial goes away with it, and would take a keyboard user's place on the page along.
  useEffect(() => {
    const isFocusLost = !document.activeElement || document.activeElement === document.body;
    if (!canStart && isFocusLost) status.current?.focus({ preventScroll: true });
  }, [canStart]);

  // Hand over the evidence once the Review Board is listening: an event sent earlier would be missed.
  useEffect(() => {
    if (phase !== "submitting" || !assessmentId || !evidence || !readyForEvidence) return;
    const submit = take === 1 ? reportLaugh : submitAttempt;
    submit(assessmentId, evidence)
      .then(() => {
        if (take === 1) setSamples((count) => count + 1);
        setPhase("submitted");
      })
      .catch((problem: Error) => {
        setError(problem.message);
        setPhase("idle");
      });
  }, [phase, take, assessmentId, evidence, readyForEvidence]);

  // If the Review Board goes quiet, let the trainee try again instead of waiting forever.
  useEffect(() => {
    if (settled || (phase !== "submitting" && phase !== "submitted")) return;
    const timer = setTimeout(() => {
      setError("The Review Board has gone quiet. Please begin again.");
      setPhase("idle");
    }, PANEL_PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [phase, settled]);

  function showSpecimens(isShown: boolean) {
    specimensAreOpen.current = isShown;
    setIsShowingSpecimens(isShown);
    if (!isShown) specimensButton.current?.focus(); // not every browser gives a clicked button the focus, so it may not go back
  }

  function forgetLastSession() {
    setAssessmentId(null);
    setAdvice(null);
    sessionStorage.removeItem(CERTIFICATE_KEY);
  }

  async function record(nextTake: 1 | 2, rush = false) {
    if (!mayRecord(specimensAreOpen.current, video.current !== null) || !video.current) return;
    setPhase("opening");
    setTake(nextTake);
    setError(null);
    setEvidence(null);
    setRefusal(null);
    setIsFarFromNotice(false);
    setLine(null);
    setInstruments(["power"]);
    setIsAlarmed(false);
    setSamples(0);
    setOldRejections(nextTake === 2 ? rejections.length : 0);
    // A rush can be refused, so the last results stay until it's accepted.
    if (nextTake === 1 && !rush) forgetLastSession();
    let isRefused = false;
    let newId: string | null = null;
    let stopReporting = async () => {};
    let stopWatching = () => {};
    try {
      const isReady = (name: Instrument) => setInstruments((names) => [...names, name]);
      const opened = await openSenses(video.current, isReady);
      senses.current = opened;
      isReady("ready");
      warnIfStillLoading();
      if (nextTake === 1) {
        isRefused = rush; // until the Lab accepts it. A camera that won't open is not a refusal.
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
      const roomDb = roomLoudness(room);
      let hasSmiled = false;
      if (reportingOn) {
        // Carries on while the sound is classified, or that pause could pass for the end of the laugh.
        stopReporting = reportEverySecond(async () => {
          await reportLaugh(reportingOn, reportSoFar(soFar, room, Date.now() - startedAt));
          setSamples((count) => count + 1);
        });
      }
      const wholeTake = await opened.observe(TAKE_MS, (now, takeSoFar) => {
        soFar = takeSoFar;
        setMoment(now);
        const signs = liveSigns(takeSoFar, roomDb);
        setLive(video.current && { signs, ...onPanel(now.face, video.current) });
        if (signs.isSmiling && !hasSmiled) {
          hasSmiled = true; // once in each trial
          setIsAlarmed(true);
        }
        setSecondsLeft(Math.max(1, Math.ceil((TAKE_MS - (Date.now() - startedAt)) / 1000)));
      });

      setPhase("reviewing");
      setLive(null);
      const recording = await stopRecording();
      opened.close();
      if (hasSmiled) buzz(); // not before now: the microphone would have heard it
      setMoment(null);
      const hearing = await listenForLaughter(recording);
      setEars(hearing.laughConfidence === null ? "unavailable" : "ready");

      await stopReporting();
      setEvidence(finalReport(wholeTake, room, hearing));
      setPhase("submitting");
    } catch (problem) {
      const show = isRefused ? setRefusal : setError;
      show(problem instanceof Error ? problem.message : "Something went wrong. Please begin again.");
      setIsFarFromNotice(rush && !isRefused);
      setPhase("idle");
    } finally {
      stopWatching();
      void stopReporting();
      senses.current?.close();
      setMoment(null);
      setLive(null);
    }
  }

  // The display stays up through 3, 2, 1, so there's time to read how it went.
  const isInLine = line !== null && !canStart && ["opening", "advised", "in line", "countdown"].includes(phase);
  const admission = progress?.log?.find(({ primitive }) => primitive === "Throttling");
  const outcome = admission && [admission.line, admission.measured && `${admission.measured}.`].filter(Boolean).join(" ");
  const isWatching = phase === "countdown" || phase === "laughing";
  const secondsRecorded = TAKE_MS / 1000 - secondsLeft;
  const isReviewing = !canStart && (phase === "reviewing" || phase === "submitting" || phase === "submitted");

  const isSampling = take === 1 && !canStart && (phase === "laughing" || isReviewing);
  const isDismissed = assessment?.status === "dismissed";
  // The one check that fails fast. Never laughing, or a sample the Lab mislaid, isn't a rejection.
  const isRejected = isDismissed && progress?.steps["check-evidence"] === "failed fast";

  const isSettling = take === 1 && isReviewing && progress?.steps["wait-for-evidence"] === "waiting" && !replaced;

  const isLoading = isReviewing || (take === 2 && phase === "opening");
  const busyLabel = phase === "laughing" ? "Recording… hold the face" : isLoading ? "Loading…" : `Begin Trial ${take}`;

  function startTake2Early() {
    if (!assessmentId) return;
    take2StartedFor.current = assessmentId;
    void startRetakeEarly(assessmentId).catch(() => {}); // if this gets lost, the countdown opens Trial 2 instead
    void record(2);
  }

  function statusLine() {
    if (isSettling) return "The Lab waits until you’ve finished laughing…";
    if (phase === "laughing" && isAlarmed) return "Anomaly detected: smile. Please continue laughing.";
    if (!canStart) return isReviewing && take === 1 && isPreparingTake2 ? "Preparing Trial 2…" : STATUS[phase];
    if (replaced) return "You started a newer session, so the Lab put this one away.";
    if (attempt) return "The Review Board has finished.";
    if (isRejected) return "Sample rejected. Not retried.";
    if (isHalftime) return "Trial 1 recorded. Next: Trial 2.";
    if (offersTake2) return "One trial remains.";
    if (missedTake2) return ABSENT;
    return take1IsOver ? "The Review Board has finished." : STATUS.idle;
  }

  const trial1Score = Math.round((assessment?.deadpanScore ?? 0) * 100);
  // Both trials' results come together, unless the countdown broke and there may be no Trial 2.
  const showsResults = isComplete || (canStart && progress?.listeners["schedule-retake"]?.status === "failed");
  const resultsAreNew = useArrived(assessmentId, progress !== null, showsResults && assessment?.status === "issued");
  const rejectionIsNew = useArrived(assessmentId, progress !== null, isRejected);
  const rejection = rejectionIsNew ? assessmentId : trial2Rejection && `${assessmentId}:${rejections.length}`;
  useEffect(() => {
    if (!rejection || buzzedFor.current === rejection) return;
    buzzedFor.current = rejection;
    buzz();
  }, [rejection]);
  const records = useLabRecords(progress);

  // The browser may not say, or may ask every time. A camera that opened on the last try settles it.
  const mayUseDevices = access === null || access === "granted" || (access !== "denied" && instruments.includes("camera"));
  const devices = mayUseDevices ? undefined : access === "denied" ? "denied" : "needed";
  const isNewcomer = phase === "idle" && take === 1 && !assessmentId;

  const notice = error && (
    <>
      {trial2Rejection && <Rejection reason={trial2Rejection.replace(" You may repeat Trial 2.", "")} isNew />}
      <p className="error" role="alert" ref={isFarFromNotice ? bringIntoView : nudgeIntoView}>
        <strong>Notice.</strong> {error}
      </p>
    </>
  );

  return (
    <>
      {isNewcomer && (
        <div className="intro">
          <p>This lab trains exactly one trade: laughing without smiling.</p>
          <ol>
            <li>Allow camera and microphone</li>
            <li>Laugh for 5 seconds, mouth level</li>
            <li>Receive your results</li>
          </ol>
        </div>
      )}
      {isComplete && notice && <div className="top-notice">{notice}</div>}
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
              {canStart && (
                <div className="start">
                  <button className="button" type="button" onClick={() => record(1)}>
                    {take1IsOver ? "Begin a new session" : "Start camera and begin Trial 1"}
                  </button>
                  <p>Needs camera and microphone · {TAKE_MS / 1000}-second recording</p>
                  <p>Keep your whole face in view of the camera.</p>
                  {!awaitsTake2 && (
                    <button className="button quiet" type="button" onClick={() => showSpecimens(true)} ref={specimensButton}>
                      ▶ Play reference specimens
                    </button>
                  )}
                </div>
              )}
              {phase === "opening" && take === 1 && (
                <BootPanel instruments={instruments} ears={ears} />
              )}
              {phase === "laughing" && live && <CameraReadouts {...live} />}
              {phase === "countdown" && <p className="big-number">{secondsLeft}</p>}
              {phase === "laughing" && (
                <>
                  <p className="recording" aria-hidden="true">
                    REC 00:0{secondsRecorded} / 00:0{TAKE_MS / 1000}
                  </p>
                  <p className="big-number cue">Laugh. {secondsLeft}</p>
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
            {ears === "unavailable" && <NoEars />}
          </div>

          <div className="controls">
            <div className="card readings">
              <h3>Live readings</h3>
              <Meter label="Laughter" tone="laugh" percent={moment ? levelOf(moment.frame) * 100 : 0} />
              <SmileGauge smile={moment?.smile ?? 0} isAlarmed={isAlarmed} />
            </div>
            {isInLine && line && <IntakeDisplay {...line} outcome={outcome} />}
            {isSampling && <SampleIntake received={samples} timeline={assessment?.timeline} />}
            {take === 1 && !isInLine && (
              <div className={`card instructions ${isNewcomer ? "privacy" : ""} ${isSampling ? "beside-display" : ""}`}>
                {/* The steps above already give the instructions, until the trial begins and they go. */}
                <h3>{isNewcomer ? "Privacy" : "Instructions"}</h3>
                <p>
                  {isNewcomer
                    ? "Audio and video stay on your device. Only measurements leave it."
                    : "Laugh for five seconds. Keep the corners of your mouth level. The Lab measures laughter, not joy."}
                </p>
              </div>
            )}

            {/* While the camera is off, the button is where the picture will be. */}
            {!canStart && (
              <div className="buttons">
                <button className={phase === "laughing" ? "button recording-now" : "button"} type="button" disabled>
                  {busyLabel}
                </button>
              </div>
            )}

            <p className="status" role="status" tabIndex={-1} ref={status}>
              {isWatching && moment?.smile === null ? "The Lab can’t see your face." : statusLine()}
            </p>
            {!awaitsTake2 && !isComplete && notice}
          </div>
        </div>
      </section>

      {assessment?.status === "issued" && showsResults && (
        <Certificate
          key={assessment.assessmentId}
          isNew={resultsAreNew}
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
      {isDismissed && <Dismissal reason={assessment?.dismissal} isRejected={isRejected} isNew={rejectionIsNew} />}

      {isShowingSpecimens && <Specimens onClose={() => showSpecimens(false)} />}
      <UnderTheHood
        progress={progress}
        isRestored={assessmentId !== null && assessmentId === restoredId}
        onRush={canStart && !awaitsTake2 ? () => record(1, true) : undefined}
        refusal={refusal}
        devices={devices}
        isDeaf={ears === "unavailable"}
      />
      {isComplete && progress?.listeners["tally-certificates"]?.status !== "failed" && (
        <LabRecords {...records} keptStraightFace={(assessment?.maxSmile ?? 0) < SMILE_THRESHOLD} />
      )}
    </>
  );
}

/** A face's place on the camera panel. */
function onPanel(face: Face | null, { videoWidth, videoHeight, clientWidth, clientHeight }: HTMLVideoElement) {
  const video = { width: videoWidth, height: videoHeight };
  const panel = { width: clientWidth, height: clientHeight };
  return { face: face && placeFace(face, video, panel), panelWidth: clientWidth };
}

const bringIntoView = (element: HTMLElement | null) => element?.scrollIntoView({ block: "center" });
/** Only as far as it takes, so the button that led to a notice stays on the screen too. */
const nudgeIntoView = (element: HTMLElement | null) => element?.scrollIntoView({ block: "nearest" });

const ABSENT = "The Lab notes your absence.";

const STATUS: Record<Phase, string> = {
  idle: "", // the start button says it
  opening: "Preparing the instruments…",
  advised: "You smiled last time, so the Lab is recalibrating.",
  "in line": "The lab is at capacity. Please remain in the waiting area.",
  countdown: "Compose your face.",
  laughing: "The Lab is watching, and listening.",
  reviewing: "The Review Board is deliberating…",
  submitting: "The Review Board is deliberating…",
  submitted: "The Review Board is deliberating…",
};
