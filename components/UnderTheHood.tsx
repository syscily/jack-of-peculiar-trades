import { newestFirst, notYetEnacted, PRIMITIVES, TOTAL } from "@/lib/instrument-log";
import { DECOYS } from "@/lib/rush";
import type { AssessmentResponse } from "@/lib/types";

type Props = {
  progress: AssessmentResponse | null;
  /** Left out while a trial is under way, since a rush starts a new session. */
  onRush?: () => void;
  refusal?: string | null;
};

/** The Instrument log: what each Inngest primitive did in this session, as it happens. */
export function UnderTheHood({ progress, onRush, refusal }: Props) {
  const entries = newestFirst(progress?.log ?? []);
  const waiting = notYetEnacted(entries);
  const status = progress?.assessment?.status;
  const hasNoLog = entries.length === 0 && (status === "issued" || status === "dismissed");
  return (
    <section id="instrument-log" className="panel" aria-labelledby="hood-heading">
      <h2 id="hood-heading">Instrument log</h2>
      {hasNoLog ? (
        <p>No log was kept for this session.</p>
      ) : (
        <>
          <p>
            Primitives enacted this session:{" "}
            <strong>
              {TOTAL - waiting.length} of {TOTAL}
            </strong>
          </p>
          <ol className="log">
            {entries.map(({ at, primitive, line, detail }) => (
              <li key={`${at}:${primitive}:${detail}`}>
                <time dateTime={at}>{new Date(at).toLocaleTimeString()}</time>
                <span className="pill">{primitive}</span>
                <div>
                  <p>{line}</p>
                  <code>{detail}</code>
                </div>
              </li>
            ))}
          </ol>
          {waiting.length > 0 && (
            <>
              <h3>Not yet enacted</h3>
              <ul className="log not-yet">
                {waiting.map((primitive) => (
                  <li key={primitive}>
                    <span className="pill">{primitive}</span>
                    <div>
                      <p>{PRIMITIVES[primitive]}</p>
                      {primitive === "Throttling" && onRush && <Rush onRush={onRush} refusal={refusal} />}
                      {primitive === "Throttling" && !onRush && status === "issued" && (
                        <p>You can send a rush once Trial 2 is over.</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}

/** The results come back above the button when a rush is refused, which pushes the reason off the screen. */
const bringIntoView = (element: HTMLElement | null) => element?.scrollIntoView({ block: "center" });

function Rush({ onRush, refusal }: { onRush: () => void; refusal?: string | null }) {
  return (
    <div className="rush">
      <button className="button quiet" type="button" onClick={onRush}>
        Send a rush
      </button>
      <p>
        Sends {DECOYS} decoy trainees ahead of you, then opens a new session for you. You wait about 15 seconds in a real
        line, kept separate from everyone else’s.
      </p>
      {refusal && (
        <p className="error" role="alert" ref={bringIntoView}>
          <strong>Notice.</strong> {refusal}
        </p>
      )}
    </div>
  );
}
