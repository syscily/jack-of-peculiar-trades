import { useState } from "react";

/** awaited: known not to be here yet. arrived: turned up while the page watched. old: was here already, or has been shown. */
type Arrival = "awaited" | "arrived" | "old";

export function nextArrival(last: Arrival | null, isHere: boolean): Arrival {
  if (last === null) return isHere ? "old" : "awaited";
  if (last === "awaited") return isHere ? "arrived" : "awaited";
  return isHere ? last : "old";
}

/**
 * Whether something has just turned up in this session, rather than being there when the page loaded. If it goes away
 * and comes back, that isn't news.
 */
export function useArrived(session: string | null, isKnown: boolean, isHere: boolean): boolean {
  const [last, setLast] = useState<{ session: string; arrival: Arrival } | null>(null);
  if (!session || !isKnown) return false;
  const arrival = nextArrival(last?.session === session ? last.arrival : null, isHere);
  if (last?.session !== session || last.arrival !== arrival) setLast({ session, arrival });
  return arrival === "arrived";
}
