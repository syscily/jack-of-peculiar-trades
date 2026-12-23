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
    return Response.json({ error: "The Lab has no such protocol on file." }, { status: 404 });
  }
  if (steps["wait-for-attempt"] !== "waiting") {
    return Response.json({ error: "The Lab is no longer waiting for Trial 2." }, { status: 409 });
  }

  // Nothing to grade isn't a poor grade. Say so, and leave the scorer waiting for another go.
  const reason = whyUngradeable(body);
  if (reason) return Response.json({ error: `${explainDismissal(reason)} You may repeat Trial 2.` }, { status: 422 });
  const evidence = parseEvidence(body);
  if (valueOf(assessment.assignment.trait, evidence.laugh) === null) {
    return Response.json({ error: "Sample rejected: no clear pitch detected. You may repeat Trial 2." }, { status: 422 });
  }

  await inngest.send(
    assignmentAttempted.create({ assessmentId: id, apprenticeId: assessment.apprenticeId, ...evidence }),
  );
  return Response.json({ ok: true }, { status: 202 });
}
