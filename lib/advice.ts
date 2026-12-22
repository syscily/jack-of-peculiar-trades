/** How long seat-apprentice's priority holds back someone who smiled last time. */
export const ADVICE_MS = 10_000;
const LINES_SHOWN = 3;
const NEXT_LINE_MS = 3_000;

/** Everyday things that would really help you frown. Each opens differently, so three in a row don't repeat. */
export const ADVICE = [
  // Things to do with your face: brows down, mouth level or lower.
  "To lessen your chances of cracking a smile, furrow your brow as if you're reading a parking ticket.",
  "Should your lips begin to curl, scowl as if your phone charger only works at one very specific angle.",
  "For best results, keep your mouth perfectly level, as if your new password can't be the same as your old password.",
  "When in doubt, turn down the corners of your mouth as if you've just sniffed old milk.",
  "Lower your brow and hold it there, as if you've found gum on your chair.",
  "It can help to press your lips together, as if someone misspelled your name in an email, even though it's… right there.",
  // Things to think about: small, familiar miseries.
  "If you feel a grin coming on, think about being on hold, and being told your call is important.",
  "To settle your cheeks, think about folding a fitted sheet, alone.",
  "When a smile begins to show, think of Wi-Fi running slow.",
  "A gentle suggestion: think about an AI saying \"You're absolutely right!\" and then making the same mistake again.",
  "It never hurts to think about stepping in something wet while wearing socks.",
  "If all else fails, think about the dentist asking how often you floss.",
];

/** Three different lines, in no particular order. */
export function pickAdvice(random: () => number = Math.random): string[] {
  const left = [...ADVICE];
  return Array.from({ length: LINES_SHOWN }, () => left.splice(Math.floor(random() * left.length), 1)[0]);
}

/** What the card shows after a while: one more line every three seconds, and a countdown that waits at 0. */
export function adviceAt(lines: string[], elapsedMs: number): { shown: string[]; secondsLeft: number } {
  return {
    shown: lines.slice(0, 1 + Math.floor(Math.max(0, elapsedMs) / NEXT_LINE_MS)),
    secondsLeft: Math.max(0, Math.ceil((ADVICE_MS - elapsedMs) / 1000)),
  };
}
