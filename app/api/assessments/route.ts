import { inngest } from "@/inngest/client";
import { assessmentStarted } from "@/inngest/events";
import { pickAdvice } from "@/lib/advice";
import { HEAD_START_MS, REFUSALS, TEST_SESSIONS, testSessions } from "@/lib/rush";
import { isUuid } from "@/lib/validate";
import { addNote, claimRush, recordVisit } from "@/lib/store";

/** The apprentice pressed Start: wake the panel. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const apprenticeId = body?.apprenticeId;
  if (!isUuid(apprenticeId)) {
    return Response.json({ error: "The Lab could not make out who you are." }, { status: 400 });
  }

  const isRush = body.rush === true;
  if (isRush) {
    const claim = await claimRush(apprenticeId);
    if (claim !== "granted") return Response.json({ error: REFUSALS[claim] }, { status: 429 });
  }

  const assessmentId = crypto.randomUUID();
  const previousId = await recordVisit(apprenticeId, assessmentId);
  const smiledLastTime = body.smiledLastTime === true;
  const midPractice = body.midPractice === true;
  // Picked here, because the run is held back while the advice is shown.
  const advice = smiledLastTime ? pickAdvice() : null;
  if (advice) await addNote(assessmentId, { advice });
  else if (midPractice) await addNote(assessmentId, { midPractice });

  const lane = `rush-${assessmentId}`;
  if (isRush) {
    const tests = testSessions(lane, { smiledLastTime, midPractice });
    await inngest.send(tests.map((session) => assessmentStarted.create(session)));
    await new Promise((resolve) => setTimeout(resolve, HEAD_START_MS));
  }

  await inngest.send(
    assessmentStarted.create({
      assessmentId,
      apprenticeId,
      firstAttempt: previousId === null,
      smiledLastTime,
      midPractice,
      ...(isRush && { lane, testSessionsAhead: TEST_SESSIONS }),
    }),
  );
  // That event cancels whatever was left of their last assessment. Noted here, because a cancelled run can't say so.
  if (previousId) await addNote(previousId, { replaced: true });

  return Response.json({ assessmentId, advice }, { status: 202 });
}
