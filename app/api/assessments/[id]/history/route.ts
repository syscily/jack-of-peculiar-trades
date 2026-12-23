import { getFile, getHistory } from "@/lib/store";
import type { HistoryResponse } from "@/lib/types";

/** The same apprentice's marks before this assessment, for the report card. The page asks once, when they're saved. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { assessment } = await getFile(id);
  if (!assessment?.apprenticeId) return Response.json({ error: "The guild has no such assessment." }, { status: 404 });
  return Response.json({ earlier: await getHistory(assessment.apprenticeId, id) } satisfies HistoryResponse);
}
