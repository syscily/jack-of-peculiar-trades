import type { Ref } from "react";
import { type Situation, STAMPS } from "@/lib/situation";

type Props = { situation: Situation; className?: string; ref?: Ref<HTMLDivElement> };

/** The Lab's stamp, in ink. Every session gets one, and only the words differ. */
export function Seal({ situation, className, ref }: Props) {
  const [first, second] = STAMPS[situation];
  return (
    <div className={className} ref={ref}>
      <span className="code">LWS Lab</span>
      <strong className={first.length > 11 ? "long" : undefined}>
        {first}
        <br />
        {second}
      </strong>
    </div>
  );
}
