import { isLaughter } from "@/lib/laughter";
import type { AssessmentResponse } from "@/lib/types";
import { FACE_POINTS, facePoints, LAUGH_POINTS, laughPoints, SPEECH_CAP } from "@/lib/scoring";
import { SMILE_THRESHOLD } from "@/lib/smile";
import { LaughTimeline } from "./LaughTimeline";
import { Seal } from "./Seal";

type Assessment = NonNullable<AssessmentResponse["assessment"]>;

export function Certificate({ assessment }: { assessment: Assessment }) {
  const { laugh, laughCertainty = 0, maxSmile = 0, maxSmileAtMs = 0, smileTimeMs = 0, deadpanScore = 0 } = assessment;
  return (
    <section className="certificate" aria-labelledby="certificate-heading">
      <p className="eyebrow">Certificate of Assessment</p>
      <h2 id="certificate-heading">Laughing Without Smiling</h2>
      <p className="score">
        {percent(deadpanScore)}
        <span className="score-label">Deadpan Score, out of 100</span>
      </p>
      <p className="verdict">“{assessment.verdict}”</p>
      {laugh && !isLaughter(laugh) && (
        <p className="unverified">
          Laughter unverified.{laugh.laughConfidence !== null && ` It sounded like speech, which scores ${SPEECH_CAP} at most.`}
        </p>
      )}
      {assessment.timeline && assessment.timeline.readings.length > 1 && (
        <LaughTimeline readings={assessment.timeline.readings} maxSmile={maxSmile} maxSmileAtMs={maxSmileAtMs} />
      )}
      <dl>
        <div>
          <dt>For a straight face</dt>
          <dd>
            {facePoints(maxSmile)} / {FACE_POINTS}
          </dd>
        </div>
        <div>
          <dt>For laughing</dt>
          <dd>
            {laughPoints(laughCertainty)} / {LAUGH_POINTS}
          </dd>
        </div>
        <div>
          <dt>Time spent laughing</dt>
          <dd>{((laugh?.durationMs ?? 0) / 1000).toFixed(1)} s</dd>
        </div>
        <div>
          <dt>Smile</dt>
          <dd>{maxSmile >= SMILE_THRESHOLD ? `Detected at ${(maxSmileAtMs / 1000).toFixed(1)} s` : "None detected"}</dd>
        </div>
        <div>
          <dt>Time spent smiling</dt>
          <dd>{(smileTimeMs / 1000).toFixed(1)} s</dd>
        </div>
      </dl>
      <Seal className="seal" />
    </section>
  );
}

function percent(value: number): number {
  return Math.round(value * 100);
}
