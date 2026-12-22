/** Shown instead of a certificate when there was nothing to grade. */
export function Dismissal({ reason }: { reason?: string }) {
  return (
    <section className="certificate dismissal" aria-labelledby="dismissal-heading">
      <p className="eyebrow">Notice from the Panel</p>
      <h2 id="dismissal-heading">No certificate was issued</h2>
      <p className="verdict">{reason}</p>
      <p>Nothing will be held against you. You are welcome to try again.</p>
    </section>
  );
}
