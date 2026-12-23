import { inngest } from "@/inngest/client";
import { retakeStartedEarly } from "@/inngest/events";
import { sentCancel } from "@/lib/instrument-log";
import { noteInLog } from "@/lib/note-in-log";
import { addNote, getFile } from "@/lib/store";

/** The apprentice can't wait: cancel the countdown and open take 2 now. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const { assessment } = await getFile(id);
  if (!assessment?.wakeAt || assessment.apprenticeId !== body?.apprenticeId) {
    return Response.json({ error: "The Lab has no such countdown on file." }, { status: 404 });
  }

  if (!assessment.take2) {
    await inngest.send(retakeStartedEarly.create({ assessmentId: id, apprenticeId: assessment.apprenticeId }));
    await addNote(id, { take2: "started early" });
    // Written here, because a cancelled run can't say so.
    await noteInLog(id, { runId: "ready-route", stepId: "cancel" }, sentCancel(Date.parse(assessment.wakeAt) - Date.now()));
  }
  return Response.json({ ok: true }, { status: 202 });
}
