import type { Attempt, Failure, LedgerEntry } from "./store";

/** What GET /api/attempts/[id] returns while the assessment runs. */
export type AttemptStatusResponse = {
  attempt: Attempt | null;
  ledger: { steps: LedgerEntry[]; replays: number };
  /** How many attempts the guild has on record for this apprentice and trade. */
  attemptsOnRecord: number | null;
  /** Set if the guild gave up on this attempt. */
  failure: Failure | null;
  /** The server's clock (ISO time), so the page can count down correctly if its own clock is off. */
  now: string;
};
