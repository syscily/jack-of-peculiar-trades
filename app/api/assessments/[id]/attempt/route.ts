import { inngest } from "@/inngest/client";
import { assignmentAttempted, attemptRejected } from "@/inngest/events";
import { getFile } from "@/lib/store";
import { explainDismissal, whyAttemptUngradeable } from "@/lib/ungradeable";
import { parseEvidence } from "@/lib/validate";

/** Far more than an honest take needs. */
const MAX_CHARACTERS = 20_000;

/** Trial 2 has been measured: hand the numbers to the waiting scorer. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const { laugh, smile } = body ?? {};
  if (JSON.stringify({ laugh, smile }).length > MAX_CHARACTERS) {
    return Response.json({ error: "Sample rejected: too much laugh for one container." }, { status: 413 });
  }

  const { assessment, steps } = await getFile(id);
  if (!assessment?.assignment || assessment.apprenticeId !== body?.apprenticeId) {
    return Response.json({ error: "The Lab has no such protocol on file." }, { status: 404 });
  }
  if (steps["wait-for-attempt"] !== "waiting") {
    return Response.json({ error: "The Lab is no longer waiting for Trial 2." }, { status: 409 });
  }

  // Nothing to grade isn't a poor grade. Say so, and leave the scorer waiting for another go.
  const { apprenticeId, assignment } = assessment;
  const reason = whyAttemptUngradeable({ laugh, smile }, assignment.trait);
  if (reason) {
    // reject-attempt fails fast on it. If this gets lost, only the log misses out.
    const rejection = attemptRejected.create({ assessmentId: id, apprenticeId, trait: assignment.trait, laugh, smile });
    await inngest.send(rejection).catch(() => {});
    return Response.json({ error: `${explainDismissal(reason)} You may repeat Trial 2.` }, { status: 422 });
  }

  await inngest.send(assignmentAttempted.create({ assessmentId: id, apprenticeId, ...parseEvidence({ laugh, smile }) }));
  return Response.json({ ok: true }, { status: 202 });
}
