import { ADVICE_MS } from "./advice";
import { getApprenticeId } from "./apprentice";
import type { Practice } from "./practice";
import { placeInLine } from "./queue";
import type { AssessmentResponse, Evidence, HistoryResponse, LaughReport } from "./types";

/** How often the page asks for news. */
export const POLL_MS = 1000;
/** And how often it counts the line in a rush. */
const LINE_POLL_MS = 500;

const STUCK = "The Lab's door is stuck. Please try again in a moment.";
/** The firewall's limit on new sessions. It answers before the Lab can, so the page has to put it into words. */
const TOO_MANY = "The Lab has admitted you several times already. Please return in a few minutes.";

type Started = { assessmentId: string; advice: string[] | null };

/** With a rush, 29 decoy trainees are sent first, so there's a real line to wait in. */
export async function startAssessment(practice: Practice, rush = false): Promise<Started> {
  return post<Started>("/api/assessments", { ...practice, ...(rush && { rush }) }, TOO_MANY);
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

/** Follows a rush's line until it's told to stop. A count that gets lost doesn't matter: another is half a second away. */
export function watchLine(assessmentId: string, show: (admitted: number) => void): () => void {
  let stopped = false;
  const watch = async () => {
    while (!stopped) {
      const response = await fetch(`/api/assessments/${assessmentId}/line`, { cache: "no-store" }).catch(() => null);
      const count = response?.ok ? await response.json().catch(() => null) : null;
      if (!stopped && count) show(count.admitted);
      await new Promise((resolve) => setTimeout(resolve, LINE_POLL_MS));
    }
  };
  void watch();
  return () => {
    stopped = true;
  };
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

/** The Lab gives its reason in words. A 429 without them came from the firewall. */
async function post<T>(url: string, body: object, tooMany = STUCK): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ apprenticeId: getApprenticeId(), ...body }),
  }).catch(() => null);
  const reply = await response?.json().catch(() => null);
  if (response?.status === 429 && typeof reply?.error !== "string") throw new Error(tooMany);
  if (!response?.ok) throw new Error(reply?.error ?? STUCK);
  return reply;
}
