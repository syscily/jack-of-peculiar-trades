import type { Ref } from "react";
import { type Situation, STAMPS } from "@/lib/situation";

type Props = { situation: Situation; className?: string; ref?: Ref<HTMLDivElement> };

/** The Lab's stamp, in ink, with what it means underneath. Every session gets one, and only the words differ. */
export function Seal({ situation, className = "", ref }: Props) {
  const [rank, caption] = STAMPS[situation];
  return (
    <div className="rank">
      <div className={`seal ${className}`} ref={ref}>
        <span className="code">LWS Lab</span>
        <strong>{rank}</strong>
      </div>
      <p className={className}>{caption}</p>
    </div>
  );
}
