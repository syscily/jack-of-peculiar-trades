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
      <p className="eyebrow">Report card for take 1</p>
      <h2 id="certificate-heading">Laughing Without Smiling</h2>
      <p className="score">
        {letterGrade(marks.overall)} <span className="score-number">({marks.overall})</span>
      </p>
      {progress?.isBest && <p className="best">Personal best!</p>}
      {laugh?.laughConfidence === null && <p className="unverified">Laughter unverified.</p>}
      <table className="report-card">
        <thead>
          <tr>
            <th scope="col">Subject</th>
            <th scope="col">Grade</th>
            {progress && <th scope="col">Progress</th>}
          </tr>
        </thead>
        <tbody>
          {subjects.map(({ name, points, outOf, change }) => (
            <tr key={name}>
              <th scope="row">{`${name} (${outOf}%)`}</th>
              <td>
                <span className="grade">{letterGrade(percentOf(points, outOf))}</span>
                {` · ${points}/${outOf}`}
              </td>
              {progress && <td>{change}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {progress && <p className="progress-summary">{progress.summary}</p>}
      <p className="comment-label">Teacher’s comment</p>
      <p className="verdict">“{verdict}”</p>
      {timeline && timeline.readings.length > 1 && (
        <LaughTimeline readings={timeline.readings} maxSmile={maxSmile} maxSmileAtMs={maxSmileAtMs} />
      )}
      <Seal className="seal" />
    </section>
  );
}
