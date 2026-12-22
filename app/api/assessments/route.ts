import { inngest } from "@/inngest/client";
import { assessmentStarted } from "@/inngest/events";
import { pickAdvice } from "@/lib/advice";
import { isUuid } from "@/lib/validate";
import { addNote, recordVisit } from "@/lib/store";

/** The apprentice pressed Start: wake the panel. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const apprenticeId = body?.apprenticeId;
  if (!isUuid(apprenticeId)) {
    return Response.json({ error: "The guild could not make out who you are." }, { status: 400 });
  }

  const assessmentId = crypto.randomUUID();
  const previousId = await recordVisit(apprenticeId, assessmentId);
  const smiledLastTime = body.smiledLastTime === true;
  const midPractice = body.midPractice === true;
  // Picked here, because the run is held back while the advice is shown.
  const advice = smiledLastTime ? pickAdvice() : null;
  if (advice) await addNote(assessmentId, { advice });
  else if (midPractice) await addNote(assessmentId, { midPractice });

  await inngest.send(
    assessmentStarted.create({
      assessmentId,
      apprenticeId,
      firstAttempt: previousId === null,
      smiledLastTime,
      midPractice,
    }),
  );
  // That event cancels whatever was left of their last assessment. Noted here, because a cancelled run can't say so.
  if (previousId) await addNote(previousId, { replaced: true });

  return Response.json({ assessmentId, advice }, { status: 202 });
}
