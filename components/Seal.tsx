/** The Lab's stamp, in ink. Decorative only. */
export function Seal({ className }: { className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      <span className="code">LWS Lab</span>
      <strong>
        Certified
        <br />
        deadpan
      </strong>
    </div>
  );
}
