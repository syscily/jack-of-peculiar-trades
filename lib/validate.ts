import type { Laugh } from "./types";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** Checks that numbers from the browser are ones a microphone could have measured. */
export function isLaugh(value: unknown): value is Laugh {
  if (typeof value !== "object" || value === null) return false;
  const { durationMs, avgDb, peakDb } = value as Record<string, unknown>;
  return isBetween(durationMs, 0, 10_000) && isBetween(avgDb, -100, 0) && isBetween(peakDb, -100, 0);
}

function isBetween(value: unknown, min: number, max: number): boolean {
  return typeof value === "number" && value >= min && value <= max;
}
