import { getFile, getLog } from "@/lib/store";
import type { AssessmentResponse } from "@/lib/types";

/** The page polls this to follow along. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // The log is for show: the page can do without it.
  const [file, log] = await Promise.all([getFile(id), getLog(id).catch(() => [])]);
  const { assessment: found, steps, attempts, listeners } = file;
  if (!found) return Response.json({ assessment: null, steps, attempts, listeners, log } satisfies AssessmentResponse);

  const { apprenticeId: _private, ...assessment } = found;
  return Response.json({ assessment, steps, attempts, listeners, log } satisfies AssessmentResponse);
}
