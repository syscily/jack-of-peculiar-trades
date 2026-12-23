import { type Trait, valueOf } from "./assignment";
import { isSomethingElse } from "./laughter";
import { TAKE_MS } from "./scoring";
import { faceTime } from "./smile";
import { parseEvidence, readEvidence, type SentEvidence } from "./validate";

/**
 * Why this take can never be graded, or null if it can. Trusts nothing the browser sent.
 * A flaky save is worth retrying; a recording of music is not.
 */
export function whyUngradeable(sent: SentEvidence): string | null {
  const evidence = readEvidence(sent);
  if (!evidence) return "missing or broken data";
  const { laugh, smile } = evidence;
  if (laugh.peakDb < -45) return "silence";
  if (isSomethingElse(laugh)) return laugh.heardInstead ? `sounded like ${laugh.heardInstead.toLowerCase()}` : "not laughter";
  // After the check above: a steady sound counts as the room, which leaves no laugh to measure.
  if (laugh.durationMs === 0) return "nothing louder than the room";
  if (laugh.durationMs < 200) return "silence";
  if (faceTime(smile.smileTimeline) < TAKE_MS / 2) return "no face in view";
  return null;
}

/** The same for take 2, which also needs whatever its assignment measures. */
export function whyAttemptUngradeable(sent: SentEvidence, trait: Trait): string | null {
  return whyUngradeable(sent) ?? (valueOf(trait, parseEvidence(sent).laugh) === null ? "no clear pitch" : null);
}

const GUILD_WORDING = new Map([
  ["missing or broken data", "Sample rejected: some of its measurements never arrived."],
  ["silence", "Sample rejected: too quiet or too brief to measure."],
  ["nothing louder than the room", "Sample rejected: the room was as loud as the laugh. Try somewhere quieter, or laugh over it."],
  ["not laughter", "Sample rejected: not recognized as laughter."],
  ["no clear pitch", "Sample rejected: no clear pitch detected."],
  ["no face in view", "Sample rejected: no face in view. The Lab needs to see you not smiling."],
]);

/** Puts a reason in the guild's words. Anything unexpected is our fault, and its details stay in Inngest. */
export function explainDismissal(reason: string): string {
  if (reason.startsWith("sounded like ")) return `Sample rejected: ${reason.replace("sounded like", "contaminated with")}.`;
  return GUILD_WORDING.get(reason) ?? "The Lab has mislaid your sample. That was our doing, not yours.";
}
