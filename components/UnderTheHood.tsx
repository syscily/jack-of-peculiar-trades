import { retakeStatus, wasReplaced } from "@/lib/progress";
import type { AssessmentResponse } from "@/lib/types";

type Step = { id: string; primitive: string; about: string };

/** The steps of inngest/functions/grade-laugh.ts, in order. */
const GRADE_LAUGH: Step[] = [
  { id: "open-assessment", primitive: "Durable step", about: "Opens your file." },
  { id: "wait-for-evidence", primitive: "Wait for event", about: "Pauses until your laugh arrives." },
  { id: "check-evidence", primitive: "Fail fast", about: "Stops at once if a take can never be graded." },
  { id: "measure-laugh", primitive: "Durable step", about: "How sure are we that it was a laugh?" },
  { id: "measure-smile", primitive: "Durable step", about: "Finds your biggest smile, and when." },
  { id: "score-deadpan", primitive: "Agent evals", about: "70 points for the face, 30 for the laugh. Scored in Inngest." },
  { id: "ask-panel-chair", primitive: "Invoke", about: "Calls a second function, and waits for its verdict." },
  { id: "choose-coaching", primitive: "Agent evals", about: "An experiment: ask for the opposite, or for more?" },
  { id: "choose-assignment", primitive: "Durable step", about: "Finds your most extreme trait and sets take 2." },
  { id: "issue-certificate", primitive: "Durable step", about: "Signs and seals the result." },
];

/** And of inngest/functions/panel-chair.ts. */
const PANEL_CHAIR: Step[] = [
  { id: "write-verdict", primitive: "Throttling", about: "Finds the words, for 10 people a minute. Others wait in line." },
];

/** And of inngest/functions/score-take-2.ts. */
const SCORE_TAKE_2: Step[] = [
  { id: "wait-for-attempt", primitive: "Wait for event", about: "Pauses until take 2 arrives, or gives up on it." },
  { id: "grade-attempt", primitive: "Agent evals", about: "A hit or a miss? Credits the coaching either way." },
];

/** Shows each step of the workflow as Inngest runs it. */
export function UnderTheHood({ progress }: { progress: AssessmentResponse | null }) {
  const retake = (progress && retakeStatus(progress, (iso) => new Date(iso).toLocaleTimeString())) ?? {
    status: "not started",
    about: "Sleeps through halftime, then opens take 2.",
  };
  return (
    <section className="panel" aria-labelledby="hood-heading">
      <h2 id="hood-heading">Under the hood</h2>
      <p>
        Take 1 is one Inngest function: <code>grade-laugh</code>. Watch it work.
      </p>
      <StepList steps={GRADE_LAUGH} progress={progress} />
      <p className="next-function">
        It asks this one for the verdict: <code>panel-chair</code>.
      </p>
      <StepList steps={PANEL_CHAIR} progress={progress} />
      <p className="next-function">
        Its certificate wakes this one, which runs halftime: <code>schedule-retake</code>.
      </p>
      <ol className="steps">
        <li data-status={retake.status}>
          <div>
            <code>halftime</code>
            <p>Sleep and cancel. {retake.about}</p>
          </div>
          <span className="step-status">{retake.status}</span>
        </li>
      </ol>
      <p className="next-function">
        When <code>grade-laugh</code> ends, it starts another to grade take 2: <code>score-take-2</code>.
      </p>
      <StepList steps={SCORE_TAKE_2} progress={progress} />
    </section>
  );
}

function StepList({ steps, progress }: { steps: Step[]; progress: AssessmentResponse | null }) {
  const replaced = wasReplaced(progress?.assessment);
  const isOver = replaced || progress?.assessment?.status === "dismissed" || progress?.steps["wait-for-attempt"] === "timed out";
  return (
    <ol className="steps">
      {steps.map(({ id, primitive, about }) => {
        const saved = progress?.steps[id] ?? (isOver ? "skipped" : "not started");
        const status = replaced && (saved === "waiting" || saved === "running") ? "cancelled" : saved;
        return (
          <li key={id} data-status={status}>
            <div>
              <code>{id}</code>
              <p>
                {primitive}. {about}
              </p>
              {status === "failed" && progress?.assessment?.dismissal && (
                <p className="failure">Stopped without retrying: {progress.assessment.dismissal}</p>
              )}
            </div>
            <span className="step-status">{status}</span>
          </li>
        );
      })}
    </ol>
  );
}
