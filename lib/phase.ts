export type Phase = "idle" | "opening" | "advised" | "in line" | "countdown" | "laughing" | "reviewing" | "submitting" | "submitted";

/** No trial is running, so the camera is off and its panel offers to start one. A trial is over once its results have settled. */
export function isAtRest(phase: Phase, isSettled: boolean): boolean {
  return phase === "idle" || (isSettled && (phase === "submitting" || phase === "submitted"));
}

/** The reference laugh and the microphone are never on together. */
export function mayRecord(isShowingSpecimens: boolean, hasCameraPanel: boolean): boolean {
  return hasCameraPanel && !isShowingSpecimens;
}
