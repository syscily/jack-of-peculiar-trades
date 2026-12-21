import type { Features } from "./types";

/** Quieter than this at its loudest moment, and the guild assumes nobody performed. */
const QUIETEST_PEAK_DB = -50;

/**
 * Is there anything here to assess? Returns why not, or null if the attempt is fine.
 * These problems are final: retrying a silent recording only produces more silence.
 */
export function reasonNotToAssess(features: Features): string | null {
  if (features.bursts === 0 || features.peakDb < QUIETEST_PEAK_DB) {
    return "The guild heard only silence. Silence is not yet a trade. Please try again, audibly.";
  }
  return null;
}
