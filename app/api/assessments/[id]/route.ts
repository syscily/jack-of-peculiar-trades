import { getFile } from "@/lib/store";
import type { AssessmentResponse } from "@/lib/types";

/** The page polls this to follow along. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { assessment: found, steps, listeners } = await getFile(id);
  if (!found) return Response.json({ assessment: null, steps, listeners } satisfies AssessmentResponse);

  const { apprenticeId: _private, ...assessment } = found;
  return Response.json({ assessment, steps, listeners } satisfies AssessmentResponse);
}
