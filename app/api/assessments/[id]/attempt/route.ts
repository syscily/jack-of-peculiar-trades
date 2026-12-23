import { inngest } from "@/inngest/client";
import { assignmentAttempted } from "@/inngest/events";
import { valueOf } from "@/lib/assignment";
import { getFile } from "@/lib/store";
import { explainDismissal, whyUngradeable } from "@/lib/ungradeable";
import { parseEvidence } from "@/lib/validate";

/** Take 2 has been measured: hand the numbers to the waiting scorer. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const { assessment, steps } = await getFile(id);
  if (!assessment?.assignment || assessment.apprenticeId !== body?.apprenticeId) {
    return Response.json({ error: "The guild has no such assignment on file." }, { status: 404 });
  }
  if (steps["wait-for-attempt"] !== "waiting") {
    return Response.json({ error: "The guild is no longer waiting for this assignment." }, { status: 409 });
  }

  // Nothing to grade isn't a poor grade. Say so, and leave the scorer waiting for another go.
  const reason = whyUngradeable(body);
  if (reason) return Response.json({ error: `${explainDismissal(reason)} You may try take 2 again.` }, { status: 422 });
  const evidence = parseEvidence(body);
  if (valueOf(assessment.assignment.trait, evidence.laugh) === null) {
    return Response.json({ error: "The panel couldn't make out a note in that. You may try take 2 again." }, { status: 422 });
  }

  await inngest.send(
    assignmentAttempted.create({ assessmentId: id, apprenticeId: assessment.apprenticeId, ...evidence }),
  );
  return Response.json({ ok: true }, { status: 202 });
}
