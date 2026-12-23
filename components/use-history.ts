import { useEffect, useState } from "react";
import { fetchHistory, POLL_MS } from "@/lib/guild-api";
import type { ListenerReport, Marks } from "@/lib/types";

const TRIES = 5;

/** The apprentice's earlier marks, once record-progress is done. Null until then: the report card doesn't wait. */
export function useHistory(assessmentId: string, report: ListenerReport | undefined): Marks[] | null {
  const [earlier, setEarlier] = useState<Marks[] | null>(null);
  // If it gave up, only this assessment is missing, and that one is left out of the comparison anyway.
  const isReady = report?.status === "saved" || report?.status === "failed";

  useEffect(() => {
    setEarlier(null);
    if (!isReady) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;

    const ask = async (triesLeft: number) => {
      const history = await fetchHistory(assessmentId);
      if (stopped) return;
      if (history) setEarlier(history.earlier);
      else if (triesLeft > 1) timer = setTimeout(ask, POLL_MS, triesLeft - 1);
    };
    void ask(TRIES);

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [assessmentId, isReady]);

  return earlier;
}
