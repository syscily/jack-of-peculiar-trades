import type { AttemptStatusResponse } from "@/lib/api-types";
import type { LedgerEntry } from "@/lib/store";

/** The step ids of inngest/functions/assess-attempt.ts, in order. */
const STEPS = [
  "inspect-attempt",
  "announce-attempt",
  "save-attempt",
  "load-baseline",
  "compare-to-baseline",
  "choose-next-note",
  "write-coach-note",
  "update-rank",
  "await-response",
  "record-response",
];

/** write-coach-note hands off to the coach's own function; its work happens in draft-note there. */
const INVOKE = { stepId: "write-coach-note", functionId: "coach-apprentice", childStep: "draft-note" };

/** await-response is a step.waitForEvent: it pauses the run until note.responded arrives, or times out. */
const WAIT = { stepId: "await-response", event: "note.responded" };

/** announce-attempt sends an event that cancels any summons waiting in this trade. */
const ANNOUNCE = { stepId: "announce-attempt", event: "attempt.heard" };

/** start-practice sends an event that starts a second function, which sleeps and then files a summons. */
const PRACTICE = {
  stepId: "start-practice",
  event: "attempt.assessed",
  functionId: "summon-apprentice",
  deadlineStep: "set-deadline",
  sleepStep: "practice-period",
  summonsStep: "file-summons",
};

/** Shows each durable step, its status, and how many times its work really ran. */
export function UnderTheHood({ status }: { status: AttemptStatusResponse | null }) {
  const byId = new Map(status?.ledger.steps.map((entry) => [entry.stepId, entry]));
  const gaveUp = Boolean(status?.failure);
  const practicing = byId.get(PRACTICE.deadlineStep)?.status === "completed";
  const practiceOver = byId.has(PRACTICE.summonsStep);
  const failureHandler = byId.get("record-failure");

  return (
    <section className="panel hood" aria-labelledby="hood-heading">
      <h2 id="hood-heading">Under the hood</h2>
      <p>
        The assessment is one Inngest function made of durable steps. A step that succeeds is saved; if a later step
        fails, Inngest retries the function but skips every saved step. The coach is a separate function with its own
        retries: <code>write-coach-note</code> invokes it and waits.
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
          {STEPS.flatMap((id) => {
            if (id === ANNOUNCE.stepId) {
              const sent = byId.has("save-attempt");
              return [
                <tr key={id}>
                  <td>
                    <code>{id}</code>
                    <div className="footnote">
                      sends <code>{ANNOUNCE.event}</code>
                    </div>
                  </td>
                  <td>
                    <span className={`step-status ${sent ? "completed" : ""}`}>
                      {sent ? "completed" : gaveUp ? "skipped" : "waiting"}
                    </span>
                  </td>
                  <td className="num">—</td>
                </tr>,
              ];
            }
            if (id === INVOKE.stepId) {
              const child = byId.get(INVOKE.childStep);
              return [
                <tr key={id}>
                  <td>
                    <code>{id}</code>
                    <div className="footnote">
                      invokes <code>{INVOKE.functionId}</code>
                    </div>
                  </td>
                  <td>
                    <span className={`step-status ${child?.status === "completed" ? "completed" : ""}`}>
                      {invokeLabel(child?.status, gaveUp)}
                    </span>
                  </td>
                  <td className="num">—</td>
                </tr>,
                <StepRow key={INVOKE.childStep} id={`↳ ${INVOKE.childStep}`} entry={child} gaveUp={gaveUp} />,
              ];
            }
            if (id === WAIT.stepId) {
              const recorded = Boolean(byId.get("record-response"));
              const waiting = Boolean(status?.attempt?.rank) && !recorded;
              const label = recorded ? "completed" : waiting ? "waiting for you" : gaveUp ? "skipped" : "waiting";
              return [
                <tr key={id}>
                  <td>
                    <code>{id}</code>
                    <div className="footnote">
                      waits for <code>{WAIT.event}</code>
                    </div>
                  </td>
                  <td>
                    <span className={`step-status ${recorded ? "completed" : ""}`}>{label}</span>
                  </td>
                  <td className="num">—</td>
                </tr>,
              ];
            }
            return [<StepRow key={id} id={id} entry={byId.get(id)} gaveUp={gaveUp} />];
          })}
          <tr>
            <td>
              <code>{PRACTICE.stepId}</code>
              <div className="footnote">
                sends <code>{PRACTICE.event}</code>, which starts <code>{PRACTICE.functionId}</code>
              </div>
            </td>
            <td>
              <span className={`step-status ${practicing ? "completed" : ""}`}>
                {practicing ? "completed" : gaveUp ? "skipped" : "waiting"}
              </span>
            </td>
            <td className="num">—</td>
          </tr>
          <StepRow id={`↳ ${PRACTICE.deadlineStep}`} entry={byId.get(PRACTICE.deadlineStep)} gaveUp={gaveUp} />
          <tr>
            <td>
              <code>↳ {PRACTICE.sleepStep}</code>
              <div className="footnote">
                cancelled by a new <code>attempt.heard</code> in this trade
              </div>
            </td>
            <td>
              <span className={`step-status ${practiceOver ? "completed" : ""}`}>
                {practiceOver ? "completed" : practicing ? "sleeping" : gaveUp ? "skipped" : "waiting"}
              </span>
            </td>
            <td className="num">—</td>
          </tr>
          <StepRow id={`↳ ${PRACTICE.summonsStep}`} entry={byId.get(PRACTICE.summonsStep)} gaveUp={gaveUp} />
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
        Assessment replays (code outside steps, run again on every retry or resume): {status?.ledger.replays ?? 0}.{" "}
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

function invokeLabel(childStatus: string | undefined, gaveUp: boolean): string {
  if (childStatus === "completed") return "completed";
  if (childStatus) return "waiting on the coach";
  return gaveUp ? "skipped" : "waiting";
}

function StepRow({ id, entry, gaveUp }: { id: string; entry: LedgerEntry | undefined; gaveUp: boolean }) {
  return (
    <tr>
      <td>
        <code>{id}</code>
      </td>
      <td>
        <span className={`step-status ${entry?.status ?? ""}`}>{stepLabel(entry?.status, gaveUp)}</span>
        {entry?.status === "failed" && entry.lastError && <div className="footnote">{entry.lastError}</div>}
      </td>
      <td className="num">{entry?.runs ?? 0}</td>
    </tr>
  );
}
