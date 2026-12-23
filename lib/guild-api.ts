import { ADVICE_MS } from "./advice";
import { getApprenticeId } from "./apprentice";
import type { Practice } from "./practice";
import { placeInLine } from "./queue";
import type { AssessmentResponse, Evidence, HistoryResponse, LaughReport } from "./types";

/** How often the page asks for news. */
export const POLL_MS = 1000;

const STUCK = "The Lab's door is stuck. Please try again in a moment.";

type Started = { assessmentId: string; advice: string[] | null };

/** With a rush, 29 empty test sessions are sent first, so there's a real line to wait in. */
export async function startAssessment(practice: Practice, rush = false): Promise<Started> {
  return post<Started>("/api/assessments", { ...practice, ...(rush && { rush }) });
}

/** Waits for the panel to open an assessment, and says so if there's a line. */
export async function waitForPanel({ assessmentId, advice }: Started, onLine: () => void): Promise<void> {
  const startedAt = Date.now();
  const holdMs = advice ? ADVICE_MS : 0;
  for (;;) {
    const place = placeInLine(await fetchAssessment(assessmentId), Date.now() - startedAt - holdMs);
    if (place === "opened") return;
    if (place === "expired") throw new Error("The lab is at capacity. Please try again shortly.");
    if (place === "replaced") throw new Error("You started a newer session, so the Lab put this one away.");
    if (place === "in line") onLine();
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

/** Reports on take 1 so far. The last report is the one that gets graded. */
export async function reportLaugh(assessmentId: string, report: LaughReport): Promise<void> {
  await post(`/api/assessments/${assessmentId}/evidence`, report);
}

/** Skips the rest of halftime. */
export async function startRetakeEarly(assessmentId: string): Promise<void> {
  await post(`/api/assessments/${assessmentId}/ready`, {});
}

/** Hands over take 2. */
export async function submitAttempt(assessmentId: string, evidence: Evidence): Promise<void> {
  await post(`/api/assessments/${assessmentId}/attempt`, evidence);
}

/** Null if the guild couldn't be reached this time; ask again later. */
export async function fetchAssessment(assessmentId: string): Promise<AssessmentResponse | null> {
  const response = await fetch(`/api/assessments/${assessmentId}`, { cache: "no-store" }).catch(() => null);
  return response?.ok ? response.json() : null;
}

/** The marks this apprentice got before this assessment. Null if the guild couldn't be reached. */
export async function fetchHistory(assessmentId: string): Promise<HistoryResponse | null> {
  const response = await fetch(`/api/assessments/${assessmentId}/history`, { cache: "no-store" }).catch(() => null);
  return response?.ok ? response.json() : null;
}

async function post<T>(url: string, body: object): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ apprenticeId: getApprenticeId(), ...body }),
  }).catch(() => null);
  const reply = await response?.json().catch(() => null);
  if (!response?.ok) throw new Error(reply?.error ?? STUCK);
  return reply;
}
