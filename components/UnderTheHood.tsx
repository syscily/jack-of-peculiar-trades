import { newestFirst, notYetEnacted, PRIMITIVES, TOTAL } from "@/lib/instrument-log";
import type { AssessmentResponse } from "@/lib/types";

/** The Instrument log: what each Inngest primitive did in this session, as it happens. */
export function UnderTheHood({ progress }: { progress: AssessmentResponse | null }) {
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
                    <p>{PRIMITIVES[primitive]}</p>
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
