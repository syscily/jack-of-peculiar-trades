import { SMILE_THRESHOLD } from "./smile";

/** Stands in for the verdict when the chair fails or takes too long. */
export const CHAIR_UNAVAILABLE = "The Review Board was unavailable. The marks stand.";

/** The panel's verdict on take 1, from a template. */
export function writeVerdict({ laughCertainty, maxSmile }: { laughCertainty: number; maxSmile: number }): string {
  if (maxSmile >= SMILE_THRESHOLD) {
    return "Laughter detected. Smile also detected. The Review Board does not take this personally, but it has written it down.";
  }
  if (laughCertainty < 0.4) {
    return "Face: correct. Laughter: closer to a rumor. The Review Board requests a larger sample.";
  }
  return "Laughter detected on an unmoved face. Joy not detected. The Review Board has no further notes, which it finds irritating.";
}
