import { getAssessment, getStepStatuses } from "@/lib/store";
import type { AssessmentResponse } from "@/lib/types";

/** The page polls this to follow along. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [found, steps] = await Promise.all([getAssessment(id), getStepStatuses(id)]);
  if (!found) return Response.json({ assessment: null, steps } satisfies AssessmentResponse);

  const { apprenticeId: _private, ...assessment } = found;
  return Response.json({ assessment, steps } satisfies AssessmentResponse);
}
