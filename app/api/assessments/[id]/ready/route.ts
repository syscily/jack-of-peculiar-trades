import { inngest } from "@/inngest/client";
import { retakeStartedEarly } from "@/inngest/events";
import { getAssessment, saveAssessment } from "@/lib/store";

/** The apprentice can't wait: cancel the countdown and open take 2 now. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const assessment = await getAssessment(id);
  if (!assessment?.wakeAt || assessment.apprenticeId !== body?.apprenticeId) {
    return Response.json({ error: "The guild has no such halftime on file." }, { status: 404 });
  }

  if (!assessment.take2) {
    await inngest.send(retakeStartedEarly.create({ assessmentId: id, apprenticeId: assessment.apprenticeId }));
    await saveAssessment(id, { take2: "started early" });
  }
  return Response.json({ ok: true }, { status: 202 });
}
