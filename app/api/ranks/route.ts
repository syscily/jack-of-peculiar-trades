import { NextResponse } from "next/server";
import { getRanks } from "@/lib/store";

/** The Guild Hall asks for one apprentice's rank in every trade. */
export async function GET(request: Request) {
  const apprenticeId = new URL(request.url).searchParams.get("apprenticeId");
  if (!apprenticeId) return NextResponse.json({ ranks: {} });
  return NextResponse.json({ ranks: await getRanks(apprenticeId) });
}
