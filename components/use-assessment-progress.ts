import { useEffect, useState } from "react";
import { fetchAssessment, POLL_MS } from "@/lib/guild-api";
import { wasReplaced } from "@/lib/progress";
import type { AssessmentResponse } from "@/lib/types";

/** A little longer than the scorer waits for Trial 2. */
const GIVE_UP_MS = 180_000;
/** The last entries in the Instrument log are written just after the session finishes, so the page looks once more. */
const LAST_LOOK_MS = 3_000;

/** Follows an assessment until the Review Board is done with it, Trial 2 included. */
export function useAssessmentProgress(assessmentId: string | null): AssessmentResponse | null {
  const [progress, setProgress] = useState<AssessmentResponse | null>(null);

  useEffect(() => {
    setProgress(null);
    if (!assessmentId) return;
    const startedAt = Date.now();
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let isLastLook = false;

    const poll = async () => {
      const next = await fetchAssessment(assessmentId);
      if (stopped) return;
      if (next) setProgress(next);
      if (isLastLook || Date.now() - startedAt > GIVE_UP_MS) return;
      isLastLook = Boolean(next && isFinished(next));
      timer = setTimeout(poll, isLastLook ? LAST_LOOK_MS : POLL_MS);
    };
    void poll();

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [assessmentId]);

  return progress;
}

function isFinished({ assessment, steps, listeners }: AssessmentResponse): boolean {
  if (wasReplaced(assessment)) return true;
  const take2IsOver = Boolean(assessment?.attempt) || steps["wait-for-attempt"] === "timed out";
  const tally = listeners["tally-certificates"]?.status;
  const isTallied = tally === "done" || tally === "failed";
  const history = listeners["record-progress"]?.status;
  const isRecorded = history === "saved" || history === "failed";
  const isReported = assessment?.status === "issued" && take2IsOver && isTallied && isRecorded;
  const settled = assessment?.status === "dismissed" || isReported;
  return settled && !Object.values(steps).includes("running");
}
