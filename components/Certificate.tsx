"use client";

import { useState } from "react";
import type { Attempt } from "@/lib/store";
import { FEATURE_LABELS, type Trade } from "@/lib/trades";
import type { Comparison, Features, NoteResponse } from "@/lib/types";
import { Seal } from "./Seal";

/** The assessment, filled in piece by piece as the guild's steps finish. */
export function Certificate({
  trade,
  attempt,
  onRespond,
}: {
  trade: Trade;
  attempt: Attempt;
  onRespond: (response: "accepted" | "contested") => Promise<boolean>;
}) {
  return (
    <section className="certificate" aria-labelledby="certificate-heading" aria-live="polite">
      <Seal className="seal" />
      <p className="eyebrow">Certificate of Assessment</p>
      <h2 id="certificate-heading">{trade.name}</h2>

      <table>
        <caption className="visually-hidden">Measurements</caption>
        <tbody>
          {trade.measured.map((key) => (
            <tr key={key}>
              <th scope="row">{FEATURE_LABELS[key].label}</th>
              <td className="num">{formatFeature(attempt.features, key)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p>{attempt.comparison ? describeComparison(attempt.comparison) : "Comparing with your baseline…"}</p>

      <p className="coach-note">{attempt.coachNote ? `“${attempt.coachNote}”` : "The coach is writing…"}</p>

      {attempt.rank ? (
        <>
          <p className="eyebrow">Rank in this trade</p>
          <p className="rank">{attempt.rank}</p>
          {attempt.rank === "Master of None" && <p>The highest rank possible.</p>}
          <NoteVerdict response={attempt.response} onRespond={onRespond} />
        </>
      ) : (
        <p className="status">Consulting the rank ledger…</p>
      )}
    </section>
  );
}

function formatFeature(features: Features, key: keyof Features): string {
  const value = features[key];
  const { unit } = FEATURE_LABELS[key];
  if (value === null) return "not detected";
  return unit ? `${value} ${unit}` : String(value);
}

function describeComparison(comparison: Comparison): string {
  if (comparison.kind === "first-attempt") {
    return "This is your first attempt, so it becomes your baseline.";
  }
  const { dimension, baselineValue, attemptValue, change, unit, improved } = comparison;
  if (change === null) {
    return `You were asked to go ${dimension}. The guild couldn't hear a pitch to compare, so no change is recorded.`;
  }
  const sign = change > 0 ? "+" : "";
  const verdict = improved ? "An improvement." : "Not yet an improvement.";
  return `You were asked to go ${dimension}. Baseline ${baselineValue} ${unit}, this attempt ${attemptValue} ${unit} (${sign}${change} ${unit}). ${verdict}`;
}

const RESPONSES: Record<NoteResponse, string> = {
  accepted: "Note accepted. The guild appreciates your openness.",
  contested: "Note contested. The guild has recorded your objection, and also the note.",
  "accepted-by-silence": "No response. The guild has taken your quiet as agreement.",
};

/** The guild waits for the apprentice to accept or contest the note; silence counts as agreement. */
function NoteVerdict({
  response,
  onRespond,
}: {
  response: NoteResponse | undefined;
  onRespond: (response: "accepted" | "contested") => Promise<boolean>;
}) {
  const [sent, setSent] = useState(false);

  if (response) return <p className="response">{RESPONSES[response]}</p>;

  const send = async (choice: "accepted" | "contested") => {
    setSent(true);
    if (!(await onRespond(choice))) setSent(false); // let them try again
  };

  return (
    <div className="response">
      <p>Do you accept the coach's note? If you say nothing, the guild will take that as agreement.</p>
      <div className="controls center">
        <button className="button" type="button" disabled={sent} onClick={() => send("accepted")}>
          Accept the note
        </button>
        <button className="button secondary" type="button" disabled={sent} onClick={() => send("contested")}>
          Contest the note
        </button>
      </div>
    </div>
  );
}
