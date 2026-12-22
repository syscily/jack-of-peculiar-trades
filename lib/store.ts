import type { Comparison, Dimension, Features, NoteResponse, Rank } from "./types";

/*
 * All persistence lives behind this module.
 *
 * TODO(before deploying): this is an in-memory store. On Vercel every function
 * instance has its own memory, so attempts would vanish between requests.
 * Swap the implementation for a hosted store (provider not chosen yet) and keep
 * the exported functions' signatures. They are already async for that reason.
 */

export type Attempt = {
  id: string;
  apprenticeId: string;
  trade: string;
  features: Features;
  submittedAt: string;
  /** Filled in by the assessment as it progresses. */
  comparison?: Comparison;
  nextDimension?: Dimension;
  coachNote?: string;
  rank?: Rank;
  response?: NoteResponse;
  /** When the practice period ends (ISO time). Set once the assessment is finished. */
  practiceEndsAt?: string;
  /** Set if the practice period ran out without another attempt. */
  summonedAt?: string;
};

/** One apprentice's standing in one trade. */
export type Standing = {
  baseline: Features | null;
  /** The note given last time: the next attempt is judged on it. */
  assignedDimension: Dimension | null;
  attempts: number;
  improvements: number;
  rank: Rank;
};

export type StepStatus = "running" | "completed" | "failed";

export type LedgerEntry = { stepId: string; runs: number; status: StepStatus; lastError?: string };

/** Why an attempt could not be assessed, written by the failure handler. */
export type Failure = { reason: string; at: string };

type Db = {
  attempts: Map<string, Attempt>;
  standings: Map<string, Standing>;
  /** attemptId -> stepId -> entry, in the order steps first ran. */
  ledger: Map<string, Map<string, LedgerEntry>>;
  /** attemptId -> how many times the function body was entered. */
  replays: Map<string, number>;
  failures: Map<string, Failure>;
};

// Next.js may load this module more than once in dev, so keep one copy on globalThis.
// Missing tables are added on reload, so a new table doesn't need a server restart.
const db: Db = (() => {
  const shared = ((globalThis as { __guildDb?: Partial<Db> }).__guildDb ??= {});
  shared.attempts ??= new Map();
  shared.standings ??= new Map();
  shared.ledger ??= new Map();
  shared.replays ??= new Map();
  shared.failures ??= new Map();
  return shared as Db;
})();

const standingKey = (apprenticeId: string, trade: string) => `${apprenticeId}:${trade}`;

const emptyStanding = (): Standing => ({
  baseline: null,
  assignedDimension: null,
  attempts: 0,
  improvements: 0,
  rank: "Apprentice",
});

// --- Attempts ---------------------------------------------------------------

/** Saves an attempt. Saving the same id twice is a no-op, so it is only counted once. */
export async function saveAttempt(attempt: Attempt): Promise<Attempt> {
  const existing = db.attempts.get(attempt.id);
  if (existing) return existing;

  db.attempts.set(attempt.id, attempt);
  const standing = await getStanding(attempt.apprenticeId, attempt.trade);
  db.standings.set(standingKey(attempt.apprenticeId, attempt.trade), {
    ...standing,
    attempts: standing.attempts + 1,
  });
  return attempt;
}

export async function getAttempt(id: string): Promise<Attempt | null> {
  return db.attempts.get(id) ?? null;
}

export async function updateAttempt(id: string, patch: Partial<Attempt>): Promise<void> {
  const attempt = db.attempts.get(id);
  if (attempt) db.attempts.set(id, { ...attempt, ...patch });
}

/** Records that an attempt could not be assessed. Recording it twice keeps the first. */
export async function recordFailure(attemptId: string, reason: string): Promise<void> {
  if (!db.failures.has(attemptId)) db.failures.set(attemptId, { reason, at: new Date().toISOString() });
}

export async function getFailure(attemptId: string): Promise<Failure | null> {
  return db.failures.get(attemptId) ?? null;
}

// --- Standings (baseline, assigned note, rank) -------------------------------

export async function getStanding(apprenticeId: string, trade: string): Promise<Standing> {
  return db.standings.get(standingKey(apprenticeId, trade)) ?? emptyStanding();
}

export async function updateStanding(apprenticeId: string, trade: string, patch: Partial<Standing>): Promise<Standing> {
  const next = { ...(await getStanding(apprenticeId, trade)), ...patch };
  db.standings.set(standingKey(apprenticeId, trade), next);
  return next;
}

/** Rank per trade slug, for the Guild Hall. Trades never attempted are left out. */
export async function getRanks(apprenticeId: string): Promise<Record<string, Rank>> {
  const ranks: Record<string, Rank> = {};
  for (const [key, standing] of db.standings) {
    const [id, trade] = key.split(":");
    if (id === apprenticeId) ranks[trade] = standing.rank;
  }
  return ranks;
}

// --- Ledger: how many times each step's work really ran ----------------------

export async function recordStepStart(attemptId: string, stepId: string): Promise<number> {
  const steps = db.ledger.get(attemptId) ?? new Map<string, LedgerEntry>();
  db.ledger.set(attemptId, steps);

  const runs = (steps.get(stepId)?.runs ?? 0) + 1;
  steps.set(stepId, { stepId, runs, status: "running" });
  return runs;
}

export async function recordStepEnd(attemptId: string, stepId: string, status: StepStatus, error?: string) {
  const entry = db.ledger.get(attemptId)?.get(stepId);
  if (entry) entry.status = status;
  if (entry) entry.lastError = error;
}

export async function recordReplay(attemptId: string): Promise<void> {
  db.replays.set(attemptId, (db.replays.get(attemptId) ?? 0) + 1);
}

export async function getLedger(attemptId: string): Promise<{ steps: LedgerEntry[]; replays: number }> {
  return {
    steps: [...(db.ledger.get(attemptId)?.values() ?? [])],
    replays: db.replays.get(attemptId) ?? 0,
  };
}
