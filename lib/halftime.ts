import type { Direction } from "./assignment";

/** How long the coach has before take 2. */
export const HALFTIME_MS = 10_000;

/** What the coach says at halftime is an experiment: does a tip about the assignment beat a general one? */
export const TAILORED_TIPS: Record<Direction, string[]> = {
  louder: [
    "Laugh like the person you're laughing at is across a parking lot.",
    "They couldn't hear you in the back. Laugh so the neighbors come to check on us, kindly.",
  ],
  quieter: [
    "Laugh like you're in a library and the librarian has seen things.",
    "Laugh like there's a baby asleep on the bench.",
  ],
  longer: [
    "Pace yourself. This laugh is a marathon, not a sprint.",
    "When you think the laugh is over, go around once more.",
  ],
  shorter: ["One burst. Get in, get out. No overtime.", "In, laugh, out. The bus is running."],
  higher: ["Laugh like you just found money in an old coat.", "Aim for the rafters. I've cleared it with the rafters."],
  lower: ["Laugh like a disappointed bear.", "Dig deep. No, lower. That's where the good laughs are kept."],
};

/** These must suit any assignment, and never hint at one. */
export const GENERIC_TIPS = [
  "Ten seconds. That's all that stands between you and greatness. And your face.",
  "I looked at your face under pressure and saw nothing. Beautiful.",
  "Hands in, everyone. It's just you. Still, hands in.",
  "Nobody drew up a play for this. I drew a circle. You're the circle.",
  "Whatever happens out there, somebody still has to stack these chairs.",
  "I believe in you. I've also never seen this sport before.",
];

export function pickTip(tips: string[], random: () => number = Math.random): string {
  return tips[Math.floor(random() * tips.length)];
}

/** Whole seconds left until the stored wake time. Never more than halftime itself, in case this device's clock is off. */
export function secondsLeft(wakeAt: string, now: number): number {
  const ms = Math.min(HALFTIME_MS, Math.max(0, Date.parse(wakeAt) - now));
  return Math.ceil(ms / 1000);
}
