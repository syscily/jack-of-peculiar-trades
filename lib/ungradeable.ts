import { isSomethingElse } from "./laughter";
import { TAKE_MS } from "./scoring";
import { faceTime } from "./smile";
import { readEvidence, type SentEvidence } from "./validate";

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

const GUILD_WORDING = new Map([
  ["missing or broken data", "Part of that take went missing. The guild can't grade what never arrived."],
  ["silence", "Silence is not a laugh."],
  ["nothing louder than the room", "The room was as loud as you were. Try somewhere quieter, or laugh over it."],
  ["not laughter", "That didn't sound like a laugh. The guild only grades laughter."],
  ["no face in view", "We need to see you not smiling. Please keep your face in view."],
]);

/** Puts a reason in the guild's words. Anything unexpected is our fault, and its details stay in Inngest. */
export function explainDismissal(reason: string): string {
  if (reason.startsWith("sounded like ")) return `That ${reason}. The guild only grades laughter.`;
  return GUILD_WORDING.get(reason) ?? "The guild has mislaid your file. That was our doing, not yours.";
}
