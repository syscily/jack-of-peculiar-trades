import { NextResponse } from "next/server";
import type { AttemptStatusResponse } from "@/lib/api-types";
import { getAttempt, getFailure, getLedger, getStanding } from "@/lib/store";

/** Polled by the trade page while the assessment runs. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [attempt, ledger, failure] = await Promise.all([getAttempt(id), getLedger(id), getFailure(id)]);
  const attemptsOnRecord = attempt ? (await getStanding(attempt.apprenticeId, attempt.trade)).attempts : null;
  return NextResponse.json<AttemptStatusResponse>({ attempt, ledger, attemptsOnRecord, failure, now: new Date().toISOString() });
}
