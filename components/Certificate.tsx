import { isLaughter } from "@/lib/laughter";
import type { AssessmentResponse } from "@/lib/types";
import { SMILE_THRESHOLD } from "@/lib/smile";
import { Seal } from "./Seal";

type Assessment = NonNullable<AssessmentResponse["assessment"]>;

export function Certificate({ assessment }: { assessment: Assessment }) {
  const { laugh, laughStrength = 0, maxSmile = 0, maxSmileAtMs = 0, smileTimeMs = 0, deadpanScore = 0 } = assessment;
  return (
    <section className="certificate" aria-labelledby="certificate-heading">
      <p className="eyebrow">Certificate of Assessment</p>
      <h2 id="certificate-heading">Laughing Without Smiling</h2>
      <p className="score">
        {percent(deadpanScore)}
        <span className="score-label">Deadpan Score, out of 100</span>
      </p>
      <p className="verdict">“{assessment.verdict}”</p>
      {laugh && !isLaughter(laugh) && <p className="unverified">Laughter unverified.</p>}
      <dl>
        <div>
          <dt>Laugh strength</dt>
          <dd>{percent(laughStrength)} / 100</dd>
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
