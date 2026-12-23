import { type Assignment, type Direction, directionOf, inUnits } from "./assignment";

const PROTOCOLS: Record<Direction, { name: string; headline: string }> = {
  louder: { name: "increase volume", headline: "Make your laugh louder." },
  quieter: { name: "reduce volume", headline: "Make your laugh quieter." },
  longer: { name: "extend duration", headline: "Make your laugh longer." },
  shorter: { name: "shorten duration", headline: "Make your laugh shorter." },
  wider: { name: "widen mouth", headline: "Open your mouth wider." },
  "more closed": { name: "close mouth", headline: "Keep your mouth more closed." },
};

/** For a record that doesn't say. It never guesses. */
const UNKNOWN = "Asked to adjust one thing for Trial 2.";

export type ProtocolCopy = {
  /** Such as "shorten duration". */
  name: string;
  /** Such as "Make your laugh shorter." */
  headline: string;
  /** Such as "Asked to make your laugh shorter: target 1.7 s (Trial 1: 3.5 s)." */
  asked: string;
};

/** The only place that puts an assignment into words. It takes the one that choose-assignment recorded. */
export function describeProtocol(assignment: Assignment | undefined): ProtocolCopy {
  if (!assignment) return { name: "not on record", headline: UNKNOWN, asked: UNKNOWN };
  const { trait, before, target } = assignment;
  const { name, headline } = PROTOCOLS[directionOf(assignment)];
  const task = headline[0].toLowerCase() + headline.slice(1, -1);
  return { name, headline, asked: `Asked to ${task}: target ${inUnits(trait, target)} (Trial 1: ${inUnits(trait, before)}).` };
}
