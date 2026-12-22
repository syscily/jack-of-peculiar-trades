import type { AssessmentResponse } from "@/lib/types";

type Step = { id: string; primitive: string; about: string };

/** The steps of inngest/functions/grade-laugh.ts, in order. */
const GRADE_LAUGH: Step[] = [
  { id: "open-assessment", primitive: "Durable step", about: "Opens your file." },
  { id: "wait-for-evidence", primitive: "Wait for event", about: "Pauses until your laugh arrives." },
  { id: "check-evidence", primitive: "Fail fast", about: "Stops at once if a take can never be graded." },
  { id: "measure-laugh", primitive: "Durable step", about: "Rates the laugh from 0 to 1." },
  { id: "measure-smile", primitive: "Durable step", about: "Finds your biggest smile, and when." },
  { id: "score-deadpan", primitive: "Agent evals", about: "Laugh strength, less any smiling. Scored in Inngest." },
  { id: "write-verdict", primitive: "Durable step", about: "Finds the words." },
  { id: "choose-coaching", primitive: "Agent evals", about: "An experiment: ask for the opposite, or for more?" },
  { id: "choose-assignment", primitive: "Durable step", about: "Finds your most extreme trait and sets take 2." },
  { id: "issue-certificate", primitive: "Durable step", about: "Signs and seals the result." },
];

/** And of inngest/functions/score-improvement.ts. */
const SCORE_IMPROVEMENT: Step[] = [
  { id: "wait-for-attempt", primitive: "Wait for event", about: "Pauses until take 2 arrives, or gives up on it." },
  { id: "grade-attempt", primitive: "Agent evals", about: "Scores your improvement, and credits the coaching." },
];

/** Shows each step of the workflow as Inngest runs it. */
export function UnderTheHood({ progress }: { progress: AssessmentResponse | null }) {
  return (
    <section className="panel" aria-labelledby="hood-heading">
      <h2 id="hood-heading">Under the hood</h2>
      <p>
        Take 1 is one Inngest function: <code>grade-laugh</code>. Watch it work.
      </p>
      <StepList steps={GRADE_LAUGH} progress={progress} />
      <p className="next-function">
        When it ends, it starts another to grade take 2: <code>score-improvement</code>.
      </p>
      <StepList steps={SCORE_IMPROVEMENT} progress={progress} />
    </section>
  );
}

function StepList({ steps, progress }: { steps: Step[]; progress: AssessmentResponse | null }) {
  const isOver = progress?.assessment?.status === "dismissed" || progress?.steps["wait-for-attempt"] === "timed out";
  return (
    <ol className="steps">
      {steps.map(({ id, primitive, about }) => {
        const status = progress?.steps[id] ?? (isOver ? "skipped" : "not started");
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
