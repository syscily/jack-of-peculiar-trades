/**
 * One clerk per assessment file: every function that writes the file shares this, so no update overwrites another.
 * Counts steps, not runs.
 */
export const ONE_CLERK = { scope: "env", key: "event.data.assessmentId", limit: 1 } as const;
