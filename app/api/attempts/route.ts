import { NextResponse } from "next/server";
import { inngest } from "@/inngest/client";
import { attemptSubmitted } from "@/inngest/events";
import { isFeatures } from "@/lib/audio";
import { isDemoMode } from "@/lib/demo";
import { findTrade } from "@/lib/trades";

/** The trade page posts its measurements here; we hand them to the guild as an event. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;

  const apprenticeId = typeof body?.apprenticeId === "string" ? body.apprenticeId : null;
  const trade = typeof body?.trade === "string" ? findTrade(body.trade) : undefined;

  if (!apprenticeId || !trade || !isFeatures(body?.features)) {
    return NextResponse.json({ error: "The guild could not read that attempt." }, { status: 400 });
  }

  const attemptId = crypto.randomUUID();

  await inngest.send(
    attemptSubmitted.create({
      attemptId,
      apprenticeId,
      trade: trade.slug,
      features: body.features,
      flakyCoach: isDemoMode() && body.flakyCoach === true,
    }),
  );

  return NextResponse.json({ attemptId }, { status: 202 });
}
