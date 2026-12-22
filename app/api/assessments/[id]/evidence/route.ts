import { inngest } from "@/inngest/client";
import { evidenceSubmitted } from "@/inngest/events";
import { getAssessment } from "@/lib/store";
import { readEvidence } from "@/lib/validate";

/** The laugh and the smile have been measured: hand the numbers to the waiting panel. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const evidence = readEvidence(body);
  if (!evidence) return Response.json({ error: "The guild could not read that laugh." }, { status: 400 });

  const assessment = await getAssessment(id);
  if (!assessment || assessment.apprenticeId !== body.apprenticeId) {
    return Response.json({ error: "The guild has no such assessment on file." }, { status: 404 });
  }
  if (assessment.status !== "waiting") {
    return Response.json({ error: "The panel is no longer waiting for this laugh." }, { status: 409 });
  }

  await inngest.send(
    evidenceSubmitted.create({ assessmentId: id, apprenticeId: assessment.apprenticeId, ...evidence }),
  );
  return Response.json({ ok: true }, { status: 202 });
}
