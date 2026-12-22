import type { AssessmentResponse } from "@/lib/types";
import { Seal } from "./Seal";

type Assessment = NonNullable<AssessmentResponse["assessment"]>;

export function Certificate({ assessment }: { assessment: Assessment }) {
  const { laugh, laughStrength = 0, deadpanScore = 0, verdict } = assessment;
  return (
    <section className="certificate" aria-labelledby="certificate-heading">
      <p className="eyebrow">Certificate of Assessment</p>
      <h2 id="certificate-heading">Laughing Without Smiling</h2>
      <p className="score">
        {percent(deadpanScore)}
        <span className="score-label">Deadpan Score, out of 100</span>
      </p>
      <p className="verdict">“{verdict}”</p>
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
          <dd>Not observed. The panel can’t see you yet, and is trusting you.</dd>
        </div>
      </dl>
      <Seal className="seal" />
    </section>
  );
}

function percent(value: number): number {
  return Math.round(value * 100);
}
