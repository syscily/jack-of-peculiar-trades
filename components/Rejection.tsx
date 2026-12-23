/** A buzzer and a ticker, for a sample that failed fast. The same words are beside it, for screen readers. */
export function Rejection({ reason, isNew }: { reason: string; isNew: boolean }) {
  return (
    <div className={isNew ? "rejection new" : "rejection"} aria-hidden="true">
      <i className="lamp lit" />
      <p className="ticker">
        <span>{reason.replace(/\.$/, "")} · Not retried</span>
      </p>
    </div>
  );
}
