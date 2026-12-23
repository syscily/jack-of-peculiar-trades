import { type CSSProperties, type ReactNode, type Ref, useEffect, useRef, useState } from "react";
import { FAIL_FAST_BY_LOUDNESS, type LogEntry, newestFirst, notYetEnacted, PRIMITIVES, TOTAL } from "@/lib/instrument-log";
import { readLogSwitch, rememberLogSwitch } from "@/lib/log-switch";
import { DECOYS } from "@/lib/rush";
import type { AssessmentResponse } from "@/lib/types";
import { Tick } from "./Digits";

type Props = {
  progress: AssessmentResponse | null;
  /** This session was already under way when the page loaded, and so were its first entries. */
  isRestored?: boolean;
  /** Left out while a trial is under way, since a rush starts a new session. */
  onRush?: () => void;
  refusal?: string | null;
  /** Left out once the camera and microphone may be used. */
  devices?: "needed" | "denied";
  /** The ear model isn't available, so music can't be recognized. */
  isDeaf?: boolean;
};

/** The Instrument log: what each Inngest primitive did in this session, as it happens. */
export function UnderTheHood({ progress, isRestored = false, onRush, refusal, devices, isDeaf = false }: Props) {
  const entries = newestFirst(progress?.log ?? []);
  const waiting = notYetEnacted(entries);
  const status = progress?.assessment?.status;
  const hasNoLog = entries.length === 0 && (status === "issued" || status === "dismissed");

  const hasLoaded = useRef(false);
  useEffect(() => {
    if (progress) hasLoaded.current = true;
  }, [progress]);
  const isNew = !isRestored || hasLoaded.current; // for entries that turn up in this render

  const [isOn, setIsOn] = useState(true);
  useEffect(() => setIsOn(readLogSwitch()), []); // the server can't know
  const flip = () => {
    setIsOn(!isOn);
    rememberLogSwitch(!isOn);
  };

  return (
    <section className="panel" aria-labelledby="hood-heading">
      <div className="log-summary">
        <h2 id="hood-heading">
          <button type="button" aria-expanded={isOn} aria-controls="log-panel" onClick={flip}>
            Instrument log
          </button>
        </h2>
        <span className={entries.length > 0 ? "lamp lit" : "lamp"} aria-hidden="true" />
        {!hasNoLog && (
          <p>
            {/* The key changes when a restored log loads, so that isn't taken for news. */}
            <Tick key={isRestored && !progress ? "loading" : "live"}>{`${TOTAL - waiting.length} of ${TOTAL}`}</Tick>{" "}
            primitives enacted
            {entries.length > 0 && (
              <>
                {"\u00a0· "}
                <span className="latest">Latest: {entries[0].primitive}</span>
              </>
            )}
          </p>
        )}
        <span className={isOn ? "log-switch on" : "log-switch"} aria-hidden="true">
          {isOn ? "On" : "Off"}
        </span>
        <p className="log-subtitle">Inngest primitives, as they happen</p>
      </div>
      {!isOn && refusal && <Refusal>{refusal}</Refusal>}
      {/* Hidden, not taken away, so switching it back on doesn't type everything again. */}
      <div id="log-panel" hidden={!isOn}>
        {hasNoLog && <p>No log was kept for this session.</p>}
        <ol className="log">
          {entries.map((entry) => (
            <Entry key={`${entry.at}:${entry.primitive}:${entry.detail}`} entry={entry} isNew={isNew} isShown={isOn} />
          ))}
        </ol>
        {!hasNoLog && waiting.length > 0 && (
          <>
            <h3>Not yet enacted</h3>
            <ul className="log not-yet">
              {waiting.map((primitive) => (
                <li key={primitive}>
                  <span className="pill">{primitive}</span>
                  <div>
                    <p>{isDeaf && primitive === "Fail fast" ? FAIL_FAST_BY_LOUDNESS : PRIMITIVES[primitive]}</p>
                    {primitive === "Throttling" && onRush && (
                      <Rush onRush={onRush} refusal={isOn ? refusal : null} devices={devices} />
                    )}
                    {primitive === "Throttling" && !onRush && status === "issued" && (
                      <p>You can send a rush once Trial 2 is over.</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

type EntryProps = { entry: LogEntry; isNew: boolean; isShown: boolean };

function Entry({ entry: { at, primitive, line, measured, rule, detail }, isNew, isShown }: EntryProps) {
  // Only what it was when it turned up matters. It doesn't type twice.
  const [isTyping, setIsTyping] = useState(isNew);
  if (isTyping && !isShown) setIsTyping(false); // nobody saw it arrive, so it's simply there when the log is back on
  return (
    <li>
      <time dateTime={at}>{new Date(at).toLocaleTimeString()}</time>
      <span className="pill">{primitive}</span>
      <div>
        <p>{isTyping ? <Typed onDone={() => setIsTyping(false)}>{line}</Typed> : line}</p>
        {(measured || rule) && (
          <p className="basis">
            {measured && (
              <>
                <span>Measured</span> {measured}
              </>
            )}
            {measured && rule && <span> · </span>}
            {rule && (
              <>
                <span>Rule</span> {rule}
              </>
            )}
          </p>
        )}
        <code>{detail}</code>
      </div>
    </li>
  );
}

/** Types a line out. The stylesheet does the timing, so the camera isn't kept waiting. Its space is there from the start. */
function Typed({ children, onDone }: { children: string; onDone: () => void }): ReactNode {
  const characters = [...children];
  return (
    <>
      <span className="for-screen-readers">{children}</span>
      <span className="typed" aria-hidden="true">
        {characters.map((character, i) => (
          <span key={i} style={{ "--i": i } as CSSProperties} onAnimationEnd={i === characters.length - 1 ? onDone : undefined}>
            {character}
          </span>
        ))}
      </span>
    </>
  );
}

/** The results come back above the button when a rush is refused, which pushes the reason off the screen. */
const bringIntoView = (element: HTMLElement | null) => element?.scrollIntoView({ block: "center" });

function Rush({ onRush, refusal, devices }: Pick<Props, "refusal" | "devices"> & { onRush: () => void }) {
  return (
    <div className="rush">
      <div>
        <button
          className="button quiet"
          type="button"
          onClick={onRush}
          disabled={devices === "denied"}
          aria-describedby={devices && "rush-needs"}
        >
          Send a rush
        </button>
        {devices && <p id="rush-needs">Needs your camera and microphone first.</p>}
      </div>
      <p>
        Sends {DECOYS} decoy trainees ahead of you, then opens a new session for you. You wait about 15 seconds in a real
        line, kept separate from everyone else’s. One rush per browser per hour.
      </p>
      {refusal && <Refusal ref={bringIntoView}>{refusal}</Refusal>}
    </div>
  );
}

function Refusal({ children, ref }: { children: string; ref?: Ref<HTMLParagraphElement> }) {
  return (
    <p className="error" role="alert" ref={ref}>
      <strong>Notice.</strong> {children}
    </p>
  );
}
