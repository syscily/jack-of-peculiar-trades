import { getApprenticeId } from "./apprentice";
import type { AssessmentResponse, Laugh } from "./types";

const STUCK = "The guild's door is stuck. Please try again in a moment.";

export async function startAssessment(): Promise<string> {
  const { assessmentId } = await post<{ assessmentId: string }>("/api/assessments", {});
  return assessmentId;
}

export async function submitEvidence(assessmentId: string, laugh: Laugh): Promise<void> {
  await post(`/api/assessments/${assessmentId}/evidence`, { laugh });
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
