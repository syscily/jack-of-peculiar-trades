import type { Direction } from "./assignment";

/** How long the coach has before take 2. */
export const HALFTIME_MS = 10_000;

/** What the coach says at halftime is an experiment: does a tip about the assignment beat a general one? */
export const TAILORED_TIPS: Record<Direction, string[]> = {
  louder: [
    "Louder, please. The microphone is not easily impressed.",
    "Louder, please. The decibel scale has been resting.",
  ],
  quieter: [
    "Quieter, please. The microphone is sitting very close.",
    "Quieter, please. The decibel scale prefers not to be startled.",
  ],
  longer: [
    "Longer, please. The Lab has booked the room for the full five seconds.",
    "Longer, please. The Lab dislikes blank space at the end of a chart.",
  ],
  shorter: [
    "Shorter, please. One burst is sufficient. The Lab will not need a second.",
    "Shorter, please. The timer considers most seconds unnecessary.",
  ],
  higher: [
    "Higher, please. The top of the pitch scale is rarely visited.",
    "Higher, please. The Lab owns more hertz than it has been using.",
  ],
  lower: [
    "Lower, please. The Lab has a policy on squeaking.",
    "Lower, please. The pitch scale also works in that direction.",
  ],
};

/** These must suit any assignment, and never hint at one. */
export const GENERIC_TIPS = [
  "Laugh as instructed. Enjoyment remains optional and discouraged.",
  "The Lab has no further advice. It finds advice unscientific.",
  "Proceed when ready. The Lab is watching the corners of your mouth.",
  "Observe the protocol, please. The Lab wrote it down to avoid a conversation.",
  "Face the camera, please. It has been instructed not to react.",
  "Laugh when the recording begins. The Lab will pretend it was not waiting.",
];

export function pickTip(tips: string[], random: () => number = Math.random): string {
  return tips[Math.floor(random() * tips.length)];
}

/** Whole seconds left until the stored wake time. Never more than halftime itself, in case this device's clock is off. */
export function secondsLeft(wakeAt: string, now: number): number {
  const ms = Math.min(HALFTIME_MS, Math.max(0, Date.parse(wakeAt) - now));
  return Math.ceil(ms / 1000);
}
