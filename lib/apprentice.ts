const KEY = "jack.apprenticeId";

/** Apprentices are anonymous: a random id kept in this browser. */
export function getApprenticeId(): string {
  const existing = localStorage.getItem(KEY);
  if (existing) return existing;
  const id = crypto.randomUUID();
  localStorage.setItem(KEY, id);
  return id;
}
