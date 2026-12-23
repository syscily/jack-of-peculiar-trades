/** Shown instead of a certificate when there was nothing to grade. */
export function Dismissal({ reason }: { reason?: string }) {
  return (
    <section className="certificate dismissal" aria-labelledby="dismissal-heading">
      <p className="eyebrow">Notice from the Review Board</p>
      <h2 id="dismissal-heading">No results were issued</h2>
      <p className="verdict">{reason}</p>
      <p>Nothing will be held against you. You are welcome to submit another sample.</p>
    </section>
  );
}
