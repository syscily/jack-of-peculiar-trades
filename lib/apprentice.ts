/** Apprentices are anonymous: a random id kept in this browser's localStorage. */
const KEY = "jopt.apprenticeId";

export function getApprenticeId(): string {
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  return id;
}
