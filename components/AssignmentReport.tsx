import { type Assignment, type Attempt, changeSince, explain, inUnits } from "@/lib/assignment";
import { describeProtocol } from "@/lib/protocol-copy";
import { MissingHead } from "./MissingHead";

type Props = { assignment?: Assignment; attempt?: Attempt; message?: string; tip?: string };

/** Trial 2's card: a hit, a miss, or a message saying why there's neither. */
export function AssignmentReport({ assignment, attempt, message, tip }: Props) {
  const { name, asked } = describeProtocol(assignment);
  return (
    <section className="trial" aria-labelledby="report-heading">
      <div className="trial-head">
        <h3 id="report-heading">Trial 2</h3>
        <p className="code">Protocol: {name}</p>
      </div>
      <p>{asked}</p>
      {attempt ? (
        <Outcome assignment={assignment} attempt={attempt} />
      ) : (
        <div className="remark absent">
          <MissingHead />
          <h4>Specimen not found.</h4>
          <p>It may have smiled and fled. {message}</p>
        </div>
      )}
      {tip && (
        <div className="technician">
          <h4>Technician’s note issued before Trial 2</h4>
          <p>{tip}</p>
        </div>
      )}
    </section>
  );
}

function Outcome({ assignment, attempt }: { assignment?: Assignment; attempt: Attempt }) {
  return (
    <>
      <div>
        <p className="eyebrow">Outcome</p>
        <p className="outcome">{attempt.hit ? "TARGET MET" : "TARGET NOT MET"}</p>
        {assignment && <p className="outcome-detail">{explain(assignment, attempt)}</p>}
      </div>
      <dl>
        {assignment && (
          <>
            <div>
              <dt>Trial 1</dt>
              <dd>{inUnits(assignment.trait, assignment.before)}</dd>
            </div>
            <div>
              <dt>Target</dt>
              <dd className="target">{inUnits(assignment.trait, assignment.target)}</dd>
            </div>
            <div>
              <dt>Trial 2</dt>
              <dd>
                {inUnits(assignment.trait, attempt.after)} ({changeSince(assignment, attempt.after)})
              </dd>
            </div>
          </>
        )}
        <div>
          <dt>Face</dt>
          <dd>{attempt.smiledAtMs === null ? "Held" : "Smiled"}</dd>
        </div>
      </dl>
      <p className="remark">{remark(attempt)}</p>
    </>
  );
}

function remark({ hit, smiledAtMs }: Attempt): string {
  if (hit) return "Done as asked, without visible enjoyment. The Lab is satisfied.";
  if (smiledAtMs !== null) return "It was a nice smile, for the record. The record is where it will stay.";
  return "The face held. The target was equally unmoved.";
}
