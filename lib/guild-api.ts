import { getApprenticeId } from "./apprentice";
import type { AssessmentResponse, Laugh, Research, Smile } from "./types";

const STUCK = "The guild's door is stuck. Please try again in a moment.";

export async function startAssessment(): Promise<string> {
  const { assessmentId } = await post<{ assessmentId: string }>("/api/assessments", {});
  return assessmentId;
}

export type Evidence = { laugh: Laugh; smile: Smile };

/** Hands over take 1. */
export async function submitEvidence(assessmentId: string, evidence: Evidence): Promise<void> {
  await post(`/api/assessments/${assessmentId}/evidence`, evidence);
}

/** Hands over take 2. */
export async function submitAttempt(assessmentId: string, evidence: Evidence): Promise<void> {
  await post(`/api/assessments/${assessmentId}/attempt`, evidence);
}

export async function fetchResearch(): Promise<Research | null> {
  const response = await fetch("/api/research", { cache: "no-store" }).catch(() => null);
  return response?.ok ? response.json() : null;
}

/** Null if the guild couldn't be reached this time; ask again later. */
export async function fetchAssessment(assessmentId: string): Promise<AssessmentResponse | null> {
  const response = await fetch(`/api/assessments/${assessmentId}`, { cache: "no-store" }).catch(() => null);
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
