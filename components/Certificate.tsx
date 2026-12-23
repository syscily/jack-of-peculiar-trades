import { type ReactNode, useRef, useState } from "react";
import { compare, letterGrade, marksFor, percentOf } from "@/lib/report-card";
import { FACE_POINTS, LAUGH_POINTS } from "@/lib/scoring";
import { reopenedBy, situationOf } from "@/lib/situation";
import type { AssessmentResponse, ListenerReport, Marks } from "@/lib/types";
import { LaughTimeline } from "./LaughTimeline";
import { Seal } from "./Seal";
import { useHistory } from "./use-history";
import { useSeen } from "./use-seen";

type Issued = NonNullable<AssessmentResponse["assessment"]>;

type Extras = {
  /** Take 2's card, beside take 1's. */
  children?: ReactNode;
  /** The button for a new session, once this one is complete. */
  restart?: ReactNode;
  /** The results came in just now, so they're printed. Otherwise they're simply there. */
  isNew?: boolean;
};

type CertificateProps = Extras & { assessment: Issued; progressReport?: ListenerReport };

/** Shows the report card at once, and adds the progress when record-progress has saved it. */
export function Certificate({ progressReport, ...rest }: CertificateProps) {
  return <ReportCard {...rest} earlier={useHistory(rest.assessment.assessmentId, progressReport) ?? []} />;
}

/** Take 1's marks: with no earlier ones, nothing is said about progress. */
export function ReportCard({ assessment, earlier, children, restart, isNew = false }: Extras & { assessment: Issued; earlier: Marks[] }) {
  const { laugh, laughCertainty = 0, maxSmile = 0, maxSmileAtMs = 0, deadpanScore = 0, timeline, verdict, attempt } = assessment;
  const marks = marksFor({ maxSmile, laughCertainty, deadpanScore });
  const progress = compare(marks, earlier);
  const trial1 = situationOf({ maxSmile, laughCertainty });
  const reopened = reopenedBy(attempt, trial1);
  const subjects = [
    { name: "Straight face", points: marks.straightFace, outOf: FACE_POINTS, change: progress?.sinceLast.straightFace },
    { name: "Laughter", points: marks.laughter, outOf: LAUGH_POINTS, change: progress?.sinceLast.laughter },
  ];

  // The stamp lands once the paper is out, and once there's someone looking at it.
  const [isPrinted, setIsPrinted] = useState(false);
  const seal = useRef<HTMLDivElement>(null);
  const isSealSeen = useSeen(seal);
  const stamp = !isNew ? "" : isPrinted && isSealSeen ? "slam" : "not-yet";

  return (
    <div className={`printer ${isNew ? "printing" : ""} ${stamp === "slam" ? "shake" : ""}`}>
      <section
        className="results"
        aria-labelledby="certificate-heading"
        onAnimationEnd={({ target, currentTarget }) => target === currentTarget && setIsPrinted(true)}
      >
        <div className="results-head">
          <div>
            <p className="code">
              {restart && "Session complete · "}Case LWS-{assessment.assessmentId.slice(0, 8)} · Specimen: one (1) laugh
            </p>
            <h2 id="certificate-heading">Results</h2>
            {progress && (
              <div className="progress">
                <p className="progress-summary">{progress.summary}</p>
                {progress.isBest && <p className="best">Personal best</p>}
              </div>
            )}
          </div>
          <div className="results-actions">
            <Barcode id={assessment.assessmentId} />
            {restart}
          </div>
        </div>

        <div className="trials">
          <section className="trial" aria-labelledby="trial-1-heading">
            <div className="trial-head">
              <h3 id="trial-1-heading">Trial 1</h3>
              <p className="code">Baseline · Graded</p>
            </div>
            <div>
              <p className="eyebrow">Classification</p>
              <p className="score">
                {letterGrade(marks.overall)} <span className="score-number">{marks.overall} / 100</span>
              </p>
              {laugh?.laughConfidence === null && <p className="unverified">Laughter unverified.</p>}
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
          </section>
          {children}
        </div>

        <div className="board-notes">
          <div>
            <p className="eyebrow">Review Board notes</p>
            <p className="verdict">{[verdict, reopened?.remark].filter(Boolean).join(" ")}</p>
          </div>
          <Seal situation={reopened?.situation ?? trial1} className={`seal ${stamp}`} ref={seal} />
          <a className="button quiet" href="#instrument-log">
            Instrument log ▸
          </a>
        </div>
      </section>
    </div>
  );
}

/** Decorative: one bar for each of the id's first 16 digits. */
function Barcode({ id }: { id: string }) {
  const widths = [...id.replaceAll("-", "").slice(0, 16)].map((digit) => 1 + (parseInt(digit, 16) % 3));
  return (
    <div className="barcode" aria-hidden="true">
      {widths.map((width, i) => (
        <span key={i} style={{ width }} />
      ))}
    </div>
  );
}
