import type { Failure } from "@/lib/store";
import { Seal } from "./Seal";

/** Shown instead of a certificate when the guild could not assess an attempt. */
export function FailureNotice({ failure }: { failure: Failure }) {
  return (
    <section className="certificate notice" aria-labelledby="notice-heading" role="alert">
      <Seal className="seal" />
      <p className="eyebrow">Notice of Non-Assessment</p>
      <h2 id="notice-heading">This attempt could not be assessed</h2>
      <p className="coach-note">{failure.reason}</p>
      <p>Nothing has been counted against you, or toward your practice. The guild does not hold silence against anyone.</p>
    </section>
  );
}
