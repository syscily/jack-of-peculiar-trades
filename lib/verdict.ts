import { SMILE_THRESHOLD } from "./smile";

/** Stands in for the verdict when the chair fails or takes too long. */
export const CHAIR_UNAVAILABLE = "The chair was unavailable. The marks stand.";

/** The panel's verdict on take 1, from a template. */
export function writeVerdict({ laughCertainty, maxSmile }: { laughCertainty: number; maxSmile: number }): string {
  if (maxSmile >= SMILE_THRESHOLD) {
    return "A smile was observed. The panel does not take this personally, but it has taken it down.";
  }
  if (laughCertainty < 0.4) {
    return "The face was correct. The laugh was closer to a rumor. The panel requests more of it.";
  }
  return "A real laugh on an unmoved face. The panel finds nothing to correct, which is itself irritating.";
}
