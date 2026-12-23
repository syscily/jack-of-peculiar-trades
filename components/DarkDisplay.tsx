import { Digits, Tick } from "./Digits";

type Props = {
  /** Two of them: a label, and either a count or a status in words. */
  rows: { label: string; count?: string; status?: string }[];
  /** The line underneath. Announced when it changes, as a status is. */
  note: string;
};

/** The Lab's own instrument: light blue digits on a dark panel. Every count that matters is shown on this one. */
export function DarkDisplay({ rows, note }: Props) {
  return (
    <div className="display">
      {rows.map(({ label, count, status }) => (
        <div key={label}>
          <p>{label}</p>
          {count !== undefined && (
            <strong>
              <Digits value={count} />
            </strong>
          )}
          {status !== undefined && (
            <strong className="display-status" aria-live="polite">
              <Tick>{status}</Tick>
            </strong>
          )}
        </div>
      ))}
      <p className="display-note" aria-live="polite">
        {note}
      </p>
    </div>
  );
}
