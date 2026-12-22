import { useEffect, useState } from "react";
import { fetchAssessment } from "@/lib/guild-api";
import type { AssessmentResponse } from "@/lib/types";

const POLL_MS = 700;
const GIVE_UP_MS = 120_000;

/** Follows an assessment until the panel is done with it. */
export function useAssessmentProgress(assessmentId: string | null): AssessmentResponse | null {
  const [progress, setProgress] = useState<AssessmentResponse | null>(null);

  useEffect(() => {
    setProgress(null);
    if (!assessmentId) return;
    const startedAt = Date.now();
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;

    const poll = async () => {
      const next = await fetchAssessment(assessmentId);
      if (stopped) return;
      if (next) setProgress(next);
      if ((next && isFinished(next)) || Date.now() - startedAt > GIVE_UP_MS) return;
      timer = setTimeout(poll, POLL_MS);
    };
    void poll();

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [assessmentId]);

  return progress;
}

function isFinished({ assessment, steps }: AssessmentResponse): boolean {
  const settled = assessment?.status === "issued" || assessment?.status === "dismissed";
  return settled && !Object.values(steps).includes("running");
}
