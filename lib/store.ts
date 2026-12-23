import { Redis } from "@upstash/redis";
import { addToTimeline } from "./timeline";
import type {
  Assessment,
  AssessmentNotes,
  Listener,
  ListenerReport,
  ListenerReports,
  Reading,
  StepAttempts,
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

type AssessmentFile = { assessment: Partial<Assessment>; steps: StepStatuses; attempts?: StepAttempts };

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

async function updateFile(id: string, change: (file: AssessmentFile) => Partial<AssessmentFile>): Promise<void> {
  const file = (await read<AssessmentFile>(fileKey(id))) ?? { assessment: {}, steps: {} };
  if (SLOW_CLERK_MS) await new Promise((resolve) => setTimeout(resolve, SLOW_CLERK_MS));
  const { assessment, steps, attempts } = change(file);
  await write(fileKey(id), {
    assessment: { ...file.assessment, ...assessment },
    steps: { ...file.steps, ...steps },
    attempts: { ...file.attempts, ...attempts },
  });
}

/** For Inngest functions only: they take turns. */
export async function saveAssessment(assessmentId: string, fields: Partial<Assessment>): Promise<void> {
  await updateFile(assessmentId, () => ({ assessment: fields }));
}

/** For Inngest functions only: they take turns. */
export async function saveStepStatus(id: string, stepId: string, status: StepStatus, attempts?: number): Promise<void> {
  await updateFile(id, () => ({ steps: { [stepId]: status }, ...(attempts && { attempts: { [stepId]: attempts } }) }));
}

/** For Inngest functions only: they take turns. Adds a whole batch in one write. */
export async function saveReadings(assessmentId: string, runId: string, batch: Reading[]): Promise<void> {
  await updateFile(assessmentId, ({ assessment }) => ({
    assessment: { timeline: addToTimeline(assessment.timeline, runId, batch) },
  }));
}

/** For API routes, which don't take turns with the functions. So their notes are kept beside the file, not in it. */
export async function addNote(assessmentId: string, note: AssessmentNotes): Promise<void> {
  await write(notesKey(assessmentId), { ...(await read<AssessmentNotes>(notesKey(assessmentId))), ...note });
}

/** What a certificate's listener says about itself. Kept beside the file, so it needs no clerk. */
export async function saveListenerReport(listener: Listener, id: string, report: ListenerReport): Promise<void> {
  await write(listenerKey(id, listener), report);
}

type FileAndNotes = { assessment: Assessment | null; steps: StepStatuses; attempts: StepAttempts; listeners: ListenerReports };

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
    attempts: file?.attempts ?? {},
    listeners: { ...(retake && { "schedule-retake": retake }), ...(tally && { "tally-certificates": tally }) },
  };
}

const GRADED = "tally:graded";
const KEPT_STRAIGHT_FACE = "tally:kept-straight-face";

/** Counts one certificate, by its id, so counting it again changes nothing. The count is kept for good. */
export async function countCertificate(assessmentId: string, keptStraightFace: boolean): Promise<Tally> {
  const laughs = await addToSet(GRADED, assessmentId);
  const straightFaces = await (keptStraightFace ? addToSet(KEPT_STRAIGHT_FACE, assessmentId) : sizeOfSet(KEPT_STRAIGHT_FACE));
  return { laughs, straightFaces };
}

/** Returns how many different ids the set now holds. */
async function addToSet(key: string, id: string): Promise<number> {
  if (redis) await redis.sadd(key, id);
  else memory().set(key, new Set(memory().get(key) as Set<string> | undefined).add(id));
  return sizeOfSet(key);
}

async function sizeOfSet(key: string): Promise<number> {
  return redis ? redis.scard(key) : ((memory().get(key) as Set<string> | undefined)?.size ?? 0);
}

/** Notes that this apprentice has begun an assessment, and returns the id of their last one, if any. */
export async function recordVisit(apprenticeId: string, assessmentId: string): Promise<string | null> {
  const key = `last-assessment:${apprenticeId}`;
  const last = await read<string>(key);
  await write(key, assessmentId);
  return last;
}
