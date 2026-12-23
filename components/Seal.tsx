import type { Ref } from "react";

/** The Lab's stamp, in ink. Decorative only. */
export function Seal({ className, ref }: { className?: string; ref?: Ref<HTMLDivElement> }) {
  return (
    <div className={className} aria-hidden="true" ref={ref}>
      <span className="code">LWS Lab</span>
      <strong>
        Certified
        <br />
        deadpan
      </strong>
    </div>
  );
}
