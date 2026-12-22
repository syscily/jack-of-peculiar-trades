import { getResearch } from "@/lib/store";

/** How the two coaching strategies compare so far. */
export async function GET() {
  return Response.json(await getResearch());
}
