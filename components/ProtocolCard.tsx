import { type Assignment, inUnits } from "@/lib/assignment";
import { describeProtocol } from "@/lib/protocol-copy";

/** What Trial 2 asks for, shown beside the countdown. */
export function ProtocolCard({ assignment, tip }: { assignment?: Assignment; tip?: string }) {
  return (
    <div className="adjustment">
      <div className="instruction">
        <p className="eyebrow">Protocol adjustment · your instruction for Trial 2</p>
        <h2 id="stage-heading">{describeProtocol(assignment).headline}</h2>
        <p>Keep the corners of your mouth level.</p>
      </div>
      {assignment && (
        <>
          <Targets assignment={assignment} />
          <div className={assignment.target > assignment.before ? "gauge" : "gauge lowers"} aria-hidden="true">
            <span className="from">Trial 1</span>
            <span className="to">Target</span>
          </div>
        </>
      )}
      {tip && (
        <div className="technician">
          <h3>Technician’s note</h3>
          <p>{tip}</p>
        </div>
      )}
    </div>
  );
}

export function Targets({ assignment: { trait, before, target } }: { assignment: Assignment }) {
  return (
    <div className="targets">
      <div>
        <p className="eyebrow">Target</p>
        <p className="target">{inUnits(trait, target)}</p>
      </div>
      <div>
        <p className="eyebrow">Trial 1</p>
        <p>{inUnits(trait, before)}</p>
      </div>
    </div>
  );
}
