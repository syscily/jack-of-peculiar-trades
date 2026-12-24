import { inngest } from "@/inngest/client";
import { laughReported } from "@/inngest/events";
import { getFile } from "@/lib/store";

/** Far more than an honest take needs. */
const MAX_CHARACTERS = 20_000;

/** A report on the laugh so far. finish-laugh passes the last one to the Review Board, which checks the numbers itself. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const { laugh = null, smile = null, reading = null } = body ?? {};
  if (JSON.stringify({ laugh, smile, reading }).length > MAX_CHARACTERS) {
    return Response.json({ error: "Sample rejected: too much laugh for one container." }, { status: 413 });
  }

  const { assessment } = await getFile(id);
  if (!assessment || assessment.apprenticeId !== body?.apprenticeId) {
    return Response.json({ error: "The Lab has no such session on file." }, { status: 404 });
  }
  // Too late to count, but not an error: the Review Board already has this laugh, or has gone home.
  if (assessment.status !== "waiting") return Response.json({ ok: true });

  await inngest.send(
    laughReported.create({
      assessmentId: id,
      apprenticeId: assessment.apprenticeId,
      elapsedMs: Number(body.elapsedMs) || 0,
      isFinal: body.isFinal === true,
      reading,
      laugh,
      smile,
    }),
  );
  return Response.json({ ok: true }, { status: 202 });
}
