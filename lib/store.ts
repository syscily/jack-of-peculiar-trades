import { Redis } from "@upstash/redis";
import type {
  Assessment,
  AssessmentNotes,
  Listener,
  ListenerReport,
  ListenerReports,
  StepStatus,
  StepStatuses,
  Tally,
} from "./types";

/*
 * Everything the guild remembers. Uses Upstash Redis when its env vars are set,
 * and plain memory otherwise. Memory is fine for `pnpm dev`, but on Vercel each
 * server instance has its own, so deploys need Redis.
 *
 * Each assessment is one file. The Inngest functions change it by reading it all
 * and writing it all back, so they must take turns. See "One clerk per assessment
 * file" in the README.
 */

type AssessmentFile = { assessment: Partial<Assessment>; steps: StepStatuses };

const ONE_DAY = 60 * 60 * 24;

/** Off unless set. Makes the clerk slow, so the turns can be watched in the Dev Server. */
const SLOW_CLERK_MS = Number(process.env.SLOW_CLERK_MS ?? 0);

const hasRedis = Boolean(process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL);
const redis = hasRedis ? Redis.fromEnv() : null;

// Next.js may load this module more than once in dev, so memory lives on globalThis.
const shared = globalThis as { __guildMemory?: Map<string, unknown> };

function memory(): Map<string, unknown> {
  if (process.env.VERCEL) throw new Error("The guild has no filing cabinet: add Upstash Redis to this Vercel project.");
  return (shared.__guildMemory ??= new Map());
}

async function read<T>(key: string): Promise<T | null> {
  return redis ? redis.get<T>(key) : ((memory().get(key) as T | undefined) ?? null);
}

async function write(key: string, value: unknown): Promise<void> {
  if (redis) await redis.set(key, value, { ex: ONE_DAY });
  else memory().set(key, value);
}

const fileKey = (assessmentId: string) => `file:${assessmentId}`;
const notesKey = (assessmentId: string) => `notes:${assessmentId}`;
const listenerKey = (assessmentId: string, listener: Listener) => `${listener}:${assessmentId}`;

async function updateFile(assessmentId: string, changes: Partial<AssessmentFile>): Promise<void> {
  const file = await read<AssessmentFile>(fileKey(assessmentId));
  if (SLOW_CLERK_MS) await new Promise((resolve) => setTimeout(resolve, SLOW_CLERK_MS));
  await write(fileKey(assessmentId), {
    assessment: { ...file?.assessment, ...changes.assessment },
    steps: { ...file?.steps, ...changes.steps },
  });
}

/** For Inngest functions only: they take turns. */
export async function saveAssessment(assessmentId: string, fields: Partial<Assessment>): Promise<void> {
  await updateFile(assessmentId, { assessment: fields });
}

/** For Inngest functions only: they take turns. */
export async function saveStepStatus(assessmentId: string, stepId: string, status: StepStatus): Promise<void> {
  await updateFile(assessmentId, { steps: { [stepId]: status } });
}

/** For API routes, which don't take turns with the functions. So their notes are kept beside the file, not in it. */
export async function addNote(assessmentId: string, note: AssessmentNotes): Promise<void> {
  await write(notesKey(assessmentId), { ...(await read<AssessmentNotes>(notesKey(assessmentId))), ...note });
}

/** What a certificate's listener says about itself. Kept beside the file, so it needs no clerk. */
export async function saveListenerReport(listener: Listener, ids: string[], report: ListenerReport): Promise<void> {
  await Promise.all(ids.map((id) => write(listenerKey(id, listener), report)));
}

type FileAndNotes = { assessment: Assessment | null; steps: StepStatuses; listeners: ListenerReports };

/** The file and everything kept beside it, or a null assessment if there's no such file. */
export async function getFile(assessmentId: string): Promise<FileAndNotes> {
  type Records = [AssessmentFile | null, AssessmentNotes | null, ListenerReport | null, ListenerReport | null];
  const keys = [
    fileKey(assessmentId),
    notesKey(assessmentId),
    listenerKey(assessmentId, "schedule-retake"),
    listenerKey(assessmentId, "tally-certificates"),
  ];
  const [file, notes, retake, tally] = redis
    ? await redis.mget<Records>(...keys)
    : (keys.map((key) => memory().get(key) ?? null) as Records);
  return {
    assessment: file || notes ? ({ ...file?.assessment, ...notes } as Assessment) : null,
    steps: file?.steps ?? {},
    listeners: { ...(retake && { "schedule-retake": retake }), ...(tally && { "tally-certificates": tally }) },
  };
}

type Certificate = { assessmentId: string; keptStraightFace: boolean };

/** Adds certificates to the running count, which is kept for good. Counting one twice changes nothing, so retries are safe. */
export async function countCertificates(certificates: Certificate[]): Promise<Tally> {
  const straight = certificates.filter(({ keptStraightFace }) => keptStraightFace);
  const laughs = await addToSet("tally:laughs", certificates);
  const straightFaces = await addToSet("tally:straight-faces", straight);
  return { laughs, straightFaces };
}

/** Adds each certificate's id, and returns how many different ones the set now holds. */
async function addToSet(key: string, certificates: Certificate[]): Promise<number> {
  const ids = certificates.map(({ assessmentId }) => assessmentId);
  if (redis) {
    if (ids.length > 0) await redis.sadd(key, ids[0], ...ids.slice(1));
    return redis.scard(key);
  }
  const set = (memory().get(key) as Set<string> | undefined) ?? new Set<string>();
  ids.forEach((id) => set.add(id));
  memory().set(key, set);
  return set.size;
}

/** Notes that this apprentice has begun an assessment, and returns the id of their last one, if any. */
export async function recordVisit(apprenticeId: string, assessmentId: string): Promise<string | null> {
  const key = `last-assessment:${apprenticeId}`;
  const last = await read<string>(key);
  await write(key, assessmentId);
  return last;
}
