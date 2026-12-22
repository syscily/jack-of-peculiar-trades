/** How long the coach has before take 2. */
export const HALFTIME_MS = 10_000;

type Speech = { line: string; direction?: string };

/** The coach's speeches. Those without a direction suit any assignment. */
export const SPEECHES: Speech[] = [
  { direction: "louder", line: "They couldn't hear you in the back, and this room has no back. Give me more." },
  { direction: "louder", line: "Louder out there! I want the neighbors to check on us, kindly." },
  { direction: "quieter", line: "Great power in the first half. Now laugh like there's a baby asleep on the bench." },
  { direction: "quieter", line: "Quiet wins championships. Nobody knows, because the winners kept it down." },
  { direction: "longer", line: "You left some laughter out on that field. Go back and finish it." },
  { direction: "longer", line: "Short laugh, big heart. Now show me the director's cut." },
  { direction: "shorter", line: "In, laugh, out. The bus is running." },
  { direction: "shorter", line: "You gave it everything out there. This time, give it about half." },
  { direction: "higher", line: "Aim for the rafters. I've cleared it with the rafters." },
  { direction: "higher", line: "I want to hear that laugh up on its tiptoes." },
  { direction: "lower", line: "Dig deep. No, lower. That's where the good laughs are kept." },
  { direction: "lower", line: "Laugh like a tuba with a clear conscience." },
  { line: "I looked at your face under pressure and saw nothing. Beautiful." },
  { line: "Hands in, everyone. It's just you. Still, hands in." },
  { line: "Nobody drew up a play for this. I drew a circle. You're the circle." },
];

/** A line that suits the assignment, such as "louder". */
export function pickSpeech(direction: string, random: () => number = Math.random): string {
  const suitable = SPEECHES.filter((speech) => !speech.direction || speech.direction === direction);
  return suitable[Math.floor(random() * suitable.length)].line;
}

/** Whole seconds left until the stored wake time. Never more than halftime itself, in case this device's clock is off. */
export function secondsLeft(wakeAt: string, now: number): number {
  const ms = Math.min(HALFTIME_MS, Math.max(0, Date.parse(wakeAt) - now));
  return Math.ceil(ms / 1000);
}
