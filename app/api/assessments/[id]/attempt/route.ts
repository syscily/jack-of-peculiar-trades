import { inngest } from "@/inngest/client";
import { assignmentAttempted } from "@/inngest/events";
import { valueOf } from "@/lib/assignment";
import { reasonToDismiss } from "@/lib/scoring";
import { getAssessment, getStepStatuses } from "@/lib/store";
import { readEvidence } from "@/lib/validate";

/** Take 2 has been measured: hand the numbers to the waiting scorer. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const evidence = readEvidence(body);
  if (!evidence) return Response.json({ error: "The guild could not read that laugh." }, { status: 400 });

  const [assessment, steps] = await Promise.all([getAssessment(id), getStepStatuses(id)]);
  if (!assessment?.assignment || assessment.apprenticeId !== body.apprenticeId) {
    return Response.json({ error: "The guild has no such assignment on file." }, { status: 404 });
  }
  if (steps["wait-for-attempt"] !== "waiting") {
    return Response.json({ error: "The guild is no longer waiting for this assignment." }, { status: 409 });
  }

  // Nothing to grade isn't a poor grade. Say so, and leave the scorer waiting for another go.
  const { laugh, smile } = evidence;
  const reason =
    reasonToDismiss(laugh, smile) ??
    (valueOf(assessment.assignment.trait, laugh) === null ? "The panel couldn't make out a note in that." : null);
  if (reason) return Response.json({ error: `${reason} You may try take 2 again.` }, { status: 422 });

  await inngest.send(
    assignmentAttempted.create({ assessmentId: id, apprenticeId: assessment.apprenticeId, laugh, smile }),
  );
  return Response.json({ ok: true }, { status: 202 });
}
