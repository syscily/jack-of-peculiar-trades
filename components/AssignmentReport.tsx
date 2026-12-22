import { type Assignment, type Attempt, directionOf, inUnits } from "@/lib/assignment";

/** Take 1 and take 2, side by side. */
export function AssignmentReport({ assignment, attempt }: { assignment: Assignment; attempt: Attempt }) {
  const { trait, before, target } = assignment;
  const { after, moved, straightFace, improvement } = attempt;
  return (
    <section className="certificate" aria-labelledby="report-heading">
      <p className="eyebrow">Assignment report</p>
      <h2 id="report-heading">Laugh {directionOf(assignment)}</h2>
      <p className="score">
        {Math.round(improvement * 100)}
        <span className="score-label">Improvement, out of 100</span>
      </p>
      <p className="verdict">{remark(moved, straightFace)}</p>
      <dl>
        <div>
          <dt>Take 1</dt>
          <dd>{inUnits(trait, before)}</dd>
        </div>
        <div>
          <dt>Target</dt>
          <dd>
            {inUnits(trait, target)} ({directionOf(assignment)})
          </dd>
        </div>
        <div>
          <dt>Take 2</dt>
          <dd>{inUnits(trait, after)}</dd>
        </div>
        <div>
          <dt>Face</dt>
          <dd>{straightFace ? "Held" : "Smiled"}</dd>
        </div>
      </dl>
    </section>
  );
}

function remark(moved: boolean, straightFace: boolean): string {
  if (!straightFace) return "The face gave way, so the rest cannot count. It was a nice smile, for the record.";
  if (!moved) return "The face held. The laugh stayed much as it was, which is a kind of loyalty.";
  return "You were asked for a different laugh and produced one, without visible enjoyment. The guild is satisfied.";
}
