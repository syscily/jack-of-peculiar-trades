/** The numbers the browser measures from one recording. No audio ever leaves the page. */
export type Features = {
  durationSec: number;
  /** Average loudness, RMS in dBFS (0 is the loudest possible, quieter is more negative). */
  avgDb: number;
  /** Loudest single sample, in dBFS. */
  peakDb: number;
  /** Median pitch in Hz, or null if nothing pitched was heard. */
  medianPitchHz: number | null;
  /** Spread of the pitch around its median, in semitones. Smaller is steadier. */
  pitchWobble: number | null;
  /** Number of separate sound bursts (claps, cackle syllables…). */
  bursts: number;
  /** Fastest rise in loudness within 50 ms, in dB. Bigger is a sharper start. */
  onsetSharpnessDb: number;
};

export const DIMENSIONS = [
  "higher",
  "lower",
  "louder",
  "softer",
  "longer",
  "shorter",
  "steadier",
] as const;

export type Dimension = (typeof DIMENSIONS)[number];

export const RANKS = ["Apprentice", "Journeyman", "Craftsman", "Master of None"] as const;

export type Rank = (typeof RANKS)[number];

/** How this attempt compares with the apprentice's baseline. */
export type Comparison =
  | { kind: "first-attempt" }
  | {
      kind: "compared";
      dimension: Dimension;
      baselineValue: number | null;
      attemptValue: number | null;
      change: number | null;
      unit: string;
      improved: boolean;
    };

/** What the apprentice said about the coach's note. Silence counts as agreement. */
export type NoteResponse = "accepted" | "contested" | "accepted-by-silence";
