import type { Dimension, Features } from "./types";

export type Trade = {
  slug: string;
  name: string;
  description: string;
  /** Which measurements the certificate shows for this trade. */
  measured: (keyof Features)[];
  /** Which notes the coach may give. Claps have no pitch, so no "higher". */
  dimensions: Dimension[];
  /** A small honest note shown on the trade page, if any. */
  honestNote?: string;
};

const ALL: Dimension[] = ["higher", "lower", "louder", "softer", "longer", "shorter", "steadier"];
const UNPITCHED: Dimension[] = ["louder", "softer", "longer", "shorter"];

export const TRADES: Trade[] = [
  {
    slug: "laughing-without-smiling",
    name: "Laughing without smiling",
    description: "A full, sincere laugh, delivered with a perfectly neutral face.",
    measured: ["durationSec", "avgDb", "bursts", "medianPitchHz"],
    dimensions: ALL,
    honestNote: "Smile not detected. We can't see you. We're trusting you.",
  },
  {
    slug: "dramatic-sighing",
    name: "Dramatic sighing",
    description: "One long exhale that tells the room you have been wronged.",
    measured: ["durationSec", "avgDb", "peakDb"],
    dimensions: UNPITCHED,
  },
  {
    slug: "thoughtful-hmm",
    name: 'Thoughtful "hmm"',
    description: "The sound of a person considering something they have already decided.",
    measured: ["durationSec", "medianPitchHz", "pitchWobble", "avgDb"],
    dimensions: ALL,
  },
  {
    slug: "single-clap",
    name: "The single clap",
    description: "One clap. Not two. The guild will count.",
    measured: ["bursts", "peakDb", "onsetSharpnessDb"],
    dimensions: ["louder", "softer"],
  },
  {
    slug: "slow-clap",
    name: "The slow clap",
    description: "Unhurried, deliberate applause, as if a plan has come together.",
    measured: ["bursts", "durationSec", "avgDb"],
    dimensions: UNPITCHED,
  },
  {
    slug: "steady-note",
    name: "Holding one steady note",
    description: "Pick a note. Keep it. Do not let it wander off.",
    measured: ["durationSec", "medianPitchHz", "pitchWobble"],
    dimensions: ALL,
  },
  {
    slug: "villain-cackle",
    name: "The villain cackle",
    description: "A laugh for a person whose plan is, at last, coming together.",
    measured: ["bursts", "medianPitchHz", "avgDb", "durationSec"],
    dimensions: ALL,
  },
  {
    slug: "the-gasp",
    name: "The gasp",
    description: "A sharp intake of breath upon learning the twist.",
    measured: ["onsetSharpnessDb", "durationSec", "peakDb"],
    dimensions: UNPITCHED,
  },
];

export function findTrade(slug: string): Trade | undefined {
  return TRADES.find((trade) => trade.slug === slug);
}

export const FEATURE_LABELS: Record<keyof Features, { label: string; unit: string }> = {
  durationSec: { label: "Duration", unit: "s" },
  avgDb: { label: "Average loudness", unit: "dB" },
  peakDb: { label: "Peak loudness", unit: "dB" },
  medianPitchHz: { label: "Median pitch", unit: "Hz" },
  pitchWobble: { label: "Pitch wobble", unit: "semitones" },
  bursts: { label: "Sound bursts", unit: "" },
  onsetSharpnessDb: { label: "Onset sharpness", unit: "dB / 50 ms" },
};
