import type { Finding, LogEntry } from "./instrument-log";
import { addToLog } from "./store";

/** The run, step and attempt that saw it. Doing the same attempt again writes nothing new. */
type Source = { runId?: string; stepId: string; attempt?: number };

/** Writes findings in the Instrument log. Call it inside the step they describe. The log is for show, so it never breaks a run. */
export async function noteInLog(assessmentId: string, { runId, stepId, attempt = 0 }: Source, ...findings: Finding[]): Promise<void> {
  if (!findings.length) return;
  const at = new Date().toISOString();
  const entries = findings.map((finding): [string, LogEntry] => [
    `${runId}:${stepId}:${attempt}:${finding.primitive}:${finding.detail}`,
    { at, ...finding },
  ]);
  await addToLog(assessmentId, entries).catch(() => {});
}
