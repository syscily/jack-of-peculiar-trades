import { NextResponse } from "next/server";
import { inngest } from "@/inngest/client";
import { noteResponded } from "@/inngest/events";
import { getAttempt } from "@/lib/store";

/** The apprentice accepts or contests the coach's note; the waiting assessment picks it up. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const response = body?.response;
  const attempt = await getAttempt(id);

  if (!attempt || attempt.apprenticeId !== body?.apprenticeId) {
    return NextResponse.json({ error: "The guild has no such attempt on record for you." }, { status: 404 });
  }
  if (response !== "accepted" && response !== "contested") {
    return NextResponse.json({ error: "Please accept or contest the note." }, { status: 400 });
  }

  await inngest.send(noteResponded.create({ attemptId: id, response }));
  return NextResponse.json({ ok: true }, { status: 202 });
}
