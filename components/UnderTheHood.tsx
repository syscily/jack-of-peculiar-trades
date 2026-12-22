import type { AssessmentResponse } from "@/lib/types";

/** The steps of inngest/functions/grade-laugh.ts, in order. */
const STEPS: { id: string; primitive: string; about: string }[] = [
  { id: "open-assessment", primitive: "Durable step", about: "Opens your file." },
  { id: "wait-for-evidence", primitive: "Wait for event", about: "Pauses until your laugh arrives." },
  { id: "check-evidence", primitive: "Fail fast", about: "Stops at once if there was no laugh." },
  { id: "measure-laugh", primitive: "Durable step", about: "Rates the laugh from 0 to 1." },
  { id: "score-deadpan", primitive: "Durable step", about: "Laugh strength, less any smiling." },
  { id: "write-verdict", primitive: "Durable step", about: "The panel chair finds the words." },
  { id: "issue-certificate", primitive: "Durable step", about: "Signs and seals the result." },
];

/** Shows each step of the workflow as Inngest runs it. */
export function UnderTheHood({ progress }: { progress: AssessmentResponse | null }) {
  const isOver = progress?.assessment?.status === "dismissed";
  return (
    <section className="panel" aria-labelledby="hood-heading">
      <h2 id="hood-heading">Under the hood</h2>
      <p>
        One laugh, one Inngest function: <code>grade-laugh</code>. Watch it work.
      </p>
      <ol className="steps">
        {STEPS.map(({ id, primitive, about }) => {
          const status = progress?.steps[id] ?? (isOver ? "skipped" : "not started");
          return (
            <li key={id} data-status={status}>
              <div>
                <code>{id}</code>
                <p>
                  {primitive}. {about}
                </p>
              </div>
              <span className="step-status">{status}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
