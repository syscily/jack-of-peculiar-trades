import { Rejection } from "./Rejection";

type Props = {
  reason?: string;
  /** Turned away by a fail-fast check, rather than never sent or mislaid. */
  isRejected: boolean;
  /** It happened just now, so the buzzer goes off. */
  isNew: boolean;
};

/** Shown instead of a certificate when there was nothing to grade. */
export function Dismissal({ reason = "", isRejected, isNew }: Props) {
  return (
    <section className="panel dismissal" aria-labelledby="dismissal-heading">
      <p className="eyebrow">Notice from the Review Board</p>
      <h2 id="dismissal-heading">No results were issued</h2>
      {isRejected && <Rejection reason={reason} isNew={isNew} />}
      <p className="verdict">{reason}</p>
      <p>Nothing will be held against you. You are welcome to submit another sample.</p>
    </section>
  );
}
