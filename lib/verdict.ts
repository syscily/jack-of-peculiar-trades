/** The panel chair's verdict, from a template. */
export function writeVerdict(deadpanScore: number): string {
  if (deadpanScore >= 0.8) return "A thunderous laugh, apparently about nothing. The panel is shaken, and proud.";
  if (deadpanScore >= 0.6) return "A sturdy laugh, delivered with no visible cause. The panel nodded once, together.";
  if (deadpanScore >= 0.4) return "A serviceable laugh. The panel has heard furniture with more conviction, but not much more.";
  if (deadpanScore >= 0.2) return "A modest laugh. The panel leaned in to hear it, and was glad it did.";
  return "Technically a laugh. The panel checked the rulebook, and it counts.";
}
