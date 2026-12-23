import { laneOf } from "@/lib/rush";
import { countAdmitted } from "@/lib/store";

/** How many of this rush's decoys have been let in. The page asks twice a second while its trainee waits behind them. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return Response.json({ admitted: await countAdmitted(laneOf(id)) });
}
