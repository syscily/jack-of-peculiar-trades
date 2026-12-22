import { inngest } from "@/inngest/client";
import { evidenceSubmitted } from "@/inngest/events";
import { getAssessment } from "@/lib/store";

/** Far more than an honest take needs. */
const MAX_CHARACTERS = 20_000;

/** The laugh and the smile have been measured: hand the numbers to the waiting panel, which checks them itself. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const { laugh = null, smile = null } = body ?? {};
  if (JSON.stringify({ laugh, smile }).length > MAX_CHARACTERS) {
    return Response.json({ error: "That is too much laugh for one envelope." }, { status: 413 });
  }

  const assessment = await getAssessment(id);
  if (!assessment || assessment.apprenticeId !== body?.apprenticeId) {
    return Response.json({ error: "The guild has no such assessment on file." }, { status: 404 });
  }
  if (assessment.status !== "waiting") {
    return Response.json({ error: "The panel is no longer waiting for this laugh." }, { status: 409 });
  }

  await inngest.send(
    evidenceSubmitted.create({ assessmentId: id, apprenticeId: assessment.apprenticeId, laugh, smile }),
  );
  return Response.json({ ok: true }, { status: 202 });
}
