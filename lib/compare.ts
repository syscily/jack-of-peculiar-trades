import type { Comparison, Dimension, Features } from "./types";

/** Which measurement each note is judged on, and which way counts as better. */
const RULES: Record<Dimension, { feature: keyof Features; better: "up" | "down"; minChange: number; unit: string }> = {
  higher: { feature: "medianPitchHz", better: "up", minChange: 5, unit: "Hz" },
  lower: { feature: "medianPitchHz", better: "down", minChange: 5, unit: "Hz" },
  louder: { feature: "avgDb", better: "up", minChange: 1, unit: "dB" },
  softer: { feature: "avgDb", better: "down", minChange: 1, unit: "dB" },
  longer: { feature: "durationSec", better: "up", minChange: 0.2, unit: "s" },
  shorter: { feature: "durationSec", better: "down", minChange: 0.2, unit: "s" },
  steadier: { feature: "pitchWobble", better: "down", minChange: 0.05, unit: "semitones" },
};

/**
 * Compare an attempt with the baseline on the dimension the coach asked for last time.
 * No baseline (or no note yet) means this is the first attempt: it becomes the baseline.
 */
export function compareToBaseline(
  attempt: Features,
  baseline: Features | null,
  dimension: Dimension | null,
): Comparison {
  if (!baseline || !dimension) return { kind: "first-attempt" };

  const rule = RULES[dimension];
  const baselineValue = baseline[rule.feature];
  const attemptValue = attempt[rule.feature];

  if (baselineValue === null || attemptValue === null) {
    // Nothing pitched was heard, so pitch can't have moved. The guild records no change.
    return { kind: "compared", dimension, baselineValue, attemptValue, change: null, unit: rule.unit, improved: false };
  }

  const change = round(attemptValue - baselineValue);
  const improved = rule.better === "up" ? change >= rule.minChange : -change >= rule.minChange;

  return { kind: "compared", dimension, baselineValue, attemptValue, change, unit: rule.unit, improved };
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
