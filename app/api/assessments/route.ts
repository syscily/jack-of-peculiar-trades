import { inngest } from "@/inngest/client";
import { assessmentStarted } from "@/inngest/events";
import { isUuid } from "@/lib/validate";
import { recordVisit, saveAssessment } from "@/lib/store";

/** The apprentice pressed Start: wake the panel. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const apprenticeId = body?.apprenticeId;
  if (!isUuid(apprenticeId)) {
    return Response.json({ error: "The guild could not make out who you are." }, { status: 400 });
  }

  const assessmentId = crypto.randomUUID();
  const previousId = await recordVisit(apprenticeId, assessmentId);
  await inngest.send(assessmentStarted.create({ assessmentId, apprenticeId, firstAttempt: previousId === null }));
  // That event cancels whatever was left of their last assessment. Noted here, because a cancelled run can't say so.
  if (previousId) await saveAssessment(previousId, { replaced: true });

  return Response.json({ assessmentId }, { status: 202 });
}
