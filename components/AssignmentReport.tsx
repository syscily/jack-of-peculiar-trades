import { type Assignment, type Attempt, changeSince, explain, inUnits, protocolFor } from "@/lib/assignment";

/** Take 1 and take 2, side by side: a hit or a miss. */
export function AssignmentReport({ assignment, attempt }: { assignment: Assignment; attempt: Attempt }) {
  const { trait, before, target } = assignment;
  return (
    <section className="certificate" aria-labelledby="report-heading">
      <p className="eyebrow">Trial 2 of 2</p>
      <h2 id="report-heading">Protocol: {protocolFor(assignment)}</h2>
      <p className="outcome">{attempt.hit ? "TARGET MET" : "TARGET NOT MET"}</p>
      <p>{explain(assignment, attempt)}</p>
      <p className="verdict">{remark(attempt)}</p>
      <dl>
        <div>
          <dt>Trial 1</dt>
          <dd>{inUnits(trait, before)}</dd>
        </div>
        <div>
          <dt>Target</dt>
          <dd>{inUnits(trait, target)}</dd>
        </div>
        <div>
          <dt>Trial 2</dt>
          <dd>
            {inUnits(trait, attempt.after)} ({changeSince(assignment, attempt.after)})
          </dd>
        </div>
        <div>
          <dt>Face</dt>
          <dd>{attempt.smiledAtMs === null ? "Held" : "Smiled"}</dd>
        </div>
      </dl>
    </section>
  );
}

function remark({ hit, smiledAtMs }: Attempt): string {
  if (hit) return "You were asked for a different laugh and produced one, without visible enjoyment. The Lab is satisfied.";
  if (smiledAtMs !== null) return "It was a nice smile, for the record. The record is where it will stay.";
  return "The face held. The target was equally unmoved.";
}
