import { compare, letterGrade, marksFor, percentOf } from "@/lib/report-card";
import { FACE_POINTS, LAUGH_POINTS } from "@/lib/scoring";
import type { AssessmentResponse, ListenerReport, Marks } from "@/lib/types";
import { LaughTimeline } from "./LaughTimeline";
import { Seal } from "./Seal";
import { useHistory } from "./use-history";

type Issued = NonNullable<AssessmentResponse["assessment"]>;

/** Shows the report card at once, and adds the progress when record-progress has saved it. */
export function Certificate({ assessment, progressReport }: { assessment: Issued; progressReport?: ListenerReport }) {
  return <ReportCard assessment={assessment} earlier={useHistory(assessment.assessmentId, progressReport) ?? []} />;
}

/** Only what this take produced: with no earlier marks, nothing is said about progress. */
export function ReportCard({ assessment, earlier }: { assessment: Issued; earlier: Marks[] }) {
  const { laugh, laughCertainty = 0, maxSmile = 0, maxSmileAtMs = 0, deadpanScore = 0, timeline, verdict } = assessment;
  const marks = marksFor({ maxSmile, laughCertainty, deadpanScore });
  const progress = compare(marks, earlier);
  const subjects = [
    { name: "Straight face", points: marks.straightFace, outOf: FACE_POINTS, change: progress?.sinceLast.straightFace },
    { name: "Laughter", points: marks.laughter, outOf: LAUGH_POINTS, change: progress?.sinceLast.laughter },
  ];

  return (
    <section className="certificate" aria-labelledby="certificate-heading">
      <div className="case-header">
        <div>
          <h2 id="certificate-heading">Results</h2>
          <p className="code">
            Trial 1 · Case LWS-{assessment.assessmentId.slice(0, 8)} · Specimen: one (1) laugh
          </p>
        </div>
        <Barcode id={assessment.assessmentId} />
      </div>
      <div className="classification">
        <div>
          <p className="eyebrow">Classification</p>
          <p className="score">
            {letterGrade(marks.overall)} <span className="score-number">{marks.overall} / 100</span>
          </p>
        </div>
        <div>
          {progress?.isBest && <p className="best">Personal best</p>}
          {progress && <p className="progress-summary">{progress.summary}</p>}
          {laugh?.laughConfidence === null && <p className="unverified">Laughter unverified.</p>}
        </div>
      </div>
      <table className="report-card">
        <thead>
          <tr>
            <th scope="col">Measure (weight)</th>
            <th scope="col">Grade</th>
            <th scope="col">Points</th>
            {progress && <th scope="col">Since last session</th>}
          </tr>
        </thead>
        <tbody>
          {subjects.map(({ name, points, outOf, change }) => (
            <tr key={name}>
              <th scope="row">{`${name} (${outOf}%)`}</th>
              <td className="grade">{letterGrade(percentOf(points, outOf))}</td>
              <td className="readout">{`${points}/${outOf}`}</td>
              {progress && <td className="readout">{change}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {timeline && timeline.readings.length > 1 && (
        <LaughTimeline readings={timeline.readings} maxSmile={maxSmile} maxSmileAtMs={maxSmileAtMs} />
      )}
      <div className="board-notes">
        <div>
          <p className="eyebrow">Review Board notes</p>
          <p className="verdict">{verdict}</p>
        </div>
        <Seal className="seal" />
      </div>
    </section>
  );
}

/** Decorative: one bar for each character of the id. */
function Barcode({ id }: { id: string }) {
  const widths = [...id.replaceAll("-", "")].map((digit) => 1 + (parseInt(digit, 16) % 3));
  return (
    <div className="barcode" aria-hidden="true">
      {widths.map((width, i) => (
        <span key={i} style={{ width }} />
      ))}
    </div>
  );
}
