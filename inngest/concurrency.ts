/**
 * One clerk per assessment file: every function that writes the file shares this, so no update overwrites another.
 * Counts steps, not runs.
 */
export const ONE_CLERK = { scope: "env", key: "event.data.assessmentId", limit: 1 } as const;

/** Every other function, and why it needs no clerk: none of them writes an assessment's file. (The Instrument log
 * is kept beside it, one field per entry, so writing there needs no clerk.) A test checks both lists. */
export const NO_CLERK_NEEDED: Record<string, string> = {
  "seat-apprentice": "only announces whose turn it is",
  "finish-laugh": "only passes on the last report",
  "tally-certificates": "only adds to guild-wide sets",
  "record-progress": "only writes the apprentice's own history",
  "reject-attempt": "only writes in the Instrument log; the file stays open for another take 2",
  "grade-laugh-failure": "only announces the dismissal; it's grade-laugh's onFailure, which Inngest runs separately",
};
