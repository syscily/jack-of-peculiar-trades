import { inngest } from "@/inngest/client";
import { evidenceSubmitted } from "@/inngest/events";
import { getAssessment } from "@/lib/store";
import { isLaugh } from "@/lib/validate";

/** The laugh has been measured: hand the numbers to the waiting panel. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!isLaugh(body?.laugh)) {
    return Response.json({ error: "The guild could not read that laugh." }, { status: 400 });
  }

  const assessment = await getAssessment(id);
  if (!assessment || assessment.apprenticeId !== body.apprenticeId) {
    return Response.json({ error: "The guild has no such assessment on file." }, { status: 404 });
  }
  if (assessment.status !== "waiting") {
    return Response.json({ error: "The panel is no longer waiting for this laugh." }, { status: 409 });
  }

  const { durationMs, avgDb, peakDb } = body.laugh;
  await inngest.send(
    evidenceSubmitted.create({
      assessmentId: id,
      apprenticeId: assessment.apprenticeId,
      laugh: { durationMs, avgDb, peakDb },
      smile: null,
    }),
  );

  return Response.json({ ok: true }, { status: 202 });
}
