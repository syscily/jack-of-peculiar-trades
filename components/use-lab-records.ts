import { useState } from "react";
import type { AssessmentResponse, Tally } from "@/lib/types";

/**
 * The tally, and what it was the last time this page saw it. Each session only ever hears one count, so there's a
 * "before" from the second session on. It's never worked out by taking one away: others are being counted too.
 */
export function useLabRecords(progress: AssessmentResponse | null): { now?: Tally; before?: Tally } {
  const [last, setLast] = useState<{ session: string; now: Tally; before?: Tally } | null>(null);
  const session = progress?.assessment?.assessmentId;
  const report = progress?.listeners["tally-certificates"];
  if (!session) return { before: last?.now };
  if (last?.session === session) return last;
  if (report?.status !== "done") return { before: last?.now };
  const { laughs, straightFaces } = report;
  const next = { session, now: { laughs, straightFaces }, before: last?.now };
  setLast(next);
  return next;
}
