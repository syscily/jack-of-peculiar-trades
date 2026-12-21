import type { AttemptStatusResponse } from "@/lib/api-types";

/** The step ids of inngest/functions/assess-attempt.ts, in order. */
const STEPS = [
  "inspect-attempt",
  "save-attempt",
  "load-baseline",
  "compare-to-baseline",
  "choose-next-note",
  "write-coach-note",
  "update-rank",
];

/** Shows each durable step, its status, and how many times its work really ran. */
export function UnderTheHood({ status }: { status: AttemptStatusResponse | null }) {
  const byId = new Map(status?.ledger.steps.map((entry) => [entry.stepId, entry]));
  const gaveUp = Boolean(status?.failure);
  const failureHandler = byId.get("record-failure");

  return (
    <section className="panel hood" aria-labelledby="hood-heading">
      <h2 id="hood-heading">Under the hood</h2>
      <p>
        The assessment is one Inngest function made of durable steps. A step that succeeds is saved; if a later step
        fails, Inngest retries the function but skips every saved step.
      </p>

      <table>
        <thead>
          <tr>
            <th scope="col">Step</th>
            <th scope="col">Status</th>
            <th scope="col" className="num">
              Times run
            </th>
          </tr>
        </thead>
        <tbody>
          {STEPS.map((id) => {
            const entry = byId.get(id);
            const label = stepLabel(entry?.status, gaveUp);
            return (
              <tr key={id}>
                <td>
                  <code>{id}</code>
                </td>
                <td>
                  <span className={`step-status ${entry?.status ?? ""}`}>{label}</span>
                  {entry?.status === "failed" && entry.lastError && <div className="footnote">{entry.lastError}</div>}
                </td>
                <td className="num">{entry?.runs ?? 0}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {failureHandler && (
        <p className="footnote">
          Failure handler (<code>onFailure</code>): <code>record-failure</code> {failureHandler.status}, ran{" "}
          {failureHandler.runs} time{failureHandler.runs === 1 ? "" : "s"}. It runs once, after the function has failed
          for good.
        </p>
      )}

      <p className="footnote">
        Function replays (code outside steps, run again on every retry): {status?.ledger.replays ?? 0}.{" "}
        {status?.attemptsOnRecord != null &&
          `Attempts on record for this trade: ${status.attemptsOnRecord}. This one was counted once, however often the function retried.`}
      </p>
    </section>
  );
}

function stepLabel(status: string | undefined, gaveUp: boolean): string {
  if (status === "failed") return gaveUp ? "failed, stopped" : "failed, retrying";
  if (!status) return gaveUp ? "skipped" : "waiting";
  return status;
}
