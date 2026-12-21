import type { Trade } from "./trades";
import type { Comparison, Dimension } from "./types";

const NEXT_TIME: Record<Dimension, string[]> = {
  higher: ["Higher, as if you just remembered the stove.", "Higher, as if the ceiling has asked to hear it."],
  lower: ["Lower, as if delivering news about the weather in a cellar.", "Lower. Imagine you own a boat."],
  louder: ["Louder, as if the person is in the next room and slightly at fault.", "Louder. The back row has paid too."],
  softer: ["Softer, as if a cat is asleep on the instructions.", "Softer, as if confiding in a houseplant."],
  longer: ["Longer, as if the bus is also late.", "Longer. Let it overstay its welcome a little."],
  shorter: ["Shorter, as if you have another appointment.", "Shorter. Brevity is a craft too."],
  steadier: ["Steadier, as if carrying soup up the stairs.", "Steadier. Pretend the note is a full teacup."],
};

const VERDICT = {
  improved: ["The guild notes a clear improvement.", "Measurably better. The guild is quietly pleased."],
  same: ["No measurable change. The guild has seen worse, and also better.", "Unchanged. Consistency is its own small achievement."],
  first: ["Your baseline is on record. Everything from here is progress, or data.", "Baseline filed. The guild will remember this exact sound."],
};

/**
 * Writes the coach's note for next time.
 * TODO: swap these templates for a real LLM call later. Keep the same signature.
 */
export async function writeCoachNote({
  trade,
  dimension,
  comparison,
}: {
  trade: Trade;
  dimension: Dimension;
  comparison: Comparison;
}): Promise<string> {
  const seed = hash(`${trade.slug}:${dimension}:${comparison.kind}`);

  const verdicts =
    comparison.kind === "first-attempt" ? VERDICT.first : comparison.improved ? VERDICT.improved : VERDICT.same;

  const advice = pick(NEXT_TIME[dimension], seed);
  return `${pick(verdicts, seed)} Next time: ${advice[0].toLowerCase()}${advice.slice(1)}`;
}

function pick<T>(options: T[], seed: number): T {
  return options[seed % options.length];
}

function hash(text: string): number {
  let h = 0;
  for (const char of text) h = (h * 31 + char.charCodeAt(0)) >>> 0;
  return h;
}
