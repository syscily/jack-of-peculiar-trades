import { Redis } from "@upstash/redis";
import { isMeasurable } from "./assignment";
import type { LogEntry } from "./instrument-log";
import { LIMITS, type RushClaim } from "./rush";
import { addToTimeline } from "./timeline";
import type {
  Assessment,
  AssessmentNotes,
  Listener,
  ListenerReport,
  ListenerReports,
  Marks,
  Reading,
  StepAttempts,
  StepStatus,
  StepStatuses,
  Tally,
} from "./types";

/*
 * Everything the Lab remembers. Uses Upstash Redis when its env vars are set,
 * and plain memory otherwise. Memory is fine for `pnpm dev`, but on Vercel each
 * server instance has its own, so deploys need Redis.
 *
 * Each assessment is one file. The Inngest functions change it by reading it all
 * and writing it all back, so they must take turns. See "One clerk per case
 * file" in the README.
 */

type AssessmentFile = { assessment: Partial<Assessment>; steps: StepStatuses; attempts?: StepAttempts };

const FIVE_MINUTES = 60 * 5;
const ONE_DAY = 60 * 60 * 24;
const THIRTY_DAYS = 30 * ONE_DAY;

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

/** What one of the listeners for the Results says about itself. Kept beside the file, so it needs no clerk. */
export async function saveListenerReport(listener: Listener, id: string, report: ListenerReport): Promise<void> {
  await write(listenerKey(id, listener), report);
}

const logKey = (assessmentId: string) => `log:${assessmentId}`;

/** Adds to the Instrument log. The first entry under a key stays, so writing it again changes nothing. It needs no clerk. */
export async function addToLog(assessmentId: string, entries: [string, LogEntry][]): Promise<void> {
  const key = logKey(assessmentId);
  if (!redis) {
    const log = memory().get(key) as Record<string, LogEntry> | undefined;
    memory().set(key, { ...log, ...Object.fromEntries(entries.filter(([field]) => !log?.[field])) });
    return;
  }
  const pipeline = redis.pipeline();
  for (const [field, entry] of entries) pipeline.hsetnx(key, field, entry);
  await pipeline.expire(key, ONE_DAY).exec();
}

/** Everything in the log, in no particular order. Empty for sessions from before it was kept. */
export async function getLog(assessmentId: string): Promise<LogEntry[]> {
  const key = logKey(assessmentId);
  const log = redis ? await redis.hgetall<Record<string, LogEntry>>(key) : (memory().get(key) as Record<string, LogEntry> | undefined);
  return Object.values(log ?? {});
}

type FileAndNotes = { assessment: Assessment | null; steps: StepStatuses; attempts: StepAttempts; listeners: ListenerReports };

/** The file and everything kept beside it, or a null assessment if there's no such file. */
export async function getFile(assessmentId: string): Promise<FileAndNotes> {
  type Report = ListenerReport | null;
  type Records = [AssessmentFile | null, AssessmentNotes | null, Report, Report, Report];
  const keys = [
    fileKey(assessmentId),
    notesKey(assessmentId),
    listenerKey(assessmentId, "schedule-retake"),
    listenerKey(assessmentId, "tally-certificates"),
    listenerKey(assessmentId, "record-progress"),
  ];
  const [file, notes, retake, tally, progress] = redis
    ? await redis.mget<Records>(...keys)
    : (keys.map((key) => memory().get(key) ?? null) as Records);
  const assessment = file || notes ? ({ ...file?.assessment, ...notes } as Assessment) : null;
  // One that can't be measured any more is treated as not on record.
  if (assessment?.assignment && !isMeasurable(assessment.assignment)) delete assessment.assignment;
  return {
    assessment,
    steps: file?.steps ?? {},
    attempts: file?.attempts ?? {},
    listeners: {
      ...(retake && { "schedule-retake": retake }),
      ...(tally && { "tally-certificates": tally }),
      ...(progress && { "record-progress": progress }),
    },
  };
}

const GRADED = "tally:graded";
const KEPT_STRAIGHT_FACE = "tally:kept-straight-face";

/** Counts one session's Results, by id, so counting them again changes nothing. The count is kept for good. */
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

/** One trainee's assessments, in the order they were issued. */
const historyKey = (apprenticeId: string) => `progress:${apprenticeId}`;
/** The marks for each of them, by assessment id. */
const marksKey = (apprenticeId: string) => `progress-marks:${apprenticeId}`;

type Entry = { assessmentId: string; issuedAt: number; marks: Marks };

/** Adds one assessment to its trainee's history. The first entry for an id stays, so adding it again changes nothing. */
export async function saveToHistory(apprenticeId: string, assessmentId: string, issuedAt: number, marks: Marks): Promise<void> {
  if (!redis) {
    const history = (memory().get(historyKey(apprenticeId)) as Entry[] | undefined) ?? [];
    if (history.some((entry) => entry.assessmentId === assessmentId)) return;
    memory().set(historyKey(apprenticeId), [...history, { assessmentId, issuedAt, marks }]);
    return;
  }
  // Marks first, so every assessment in the list has some. Each write restarts the 30 days.
  await redis
    .pipeline()
    .hsetnx(marksKey(apprenticeId), assessmentId, marks)
    .zadd(historyKey(apprenticeId), { nx: true }, { score: issuedAt, member: assessmentId })
    .expire(marksKey(apprenticeId), THIRTY_DAYS)
    .expire(historyKey(apprenticeId), THIRTY_DAYS)
    .exec();
}

/** The marks this trainee got before this assessment, oldest first. */
export async function getHistory(apprenticeId: string, assessmentId: string): Promise<Marks[]> {
  const history = await readHistory(apprenticeId);
  const current = history.findIndex((entry) => entry.assessmentId === assessmentId);
  return (current === -1 ? history : history.slice(0, current)).map(({ marks }) => marks);
}

async function readHistory(apprenticeId: string): Promise<Omit<Entry, "issuedAt">[]> {
  if (!redis) {
    const history = (memory().get(historyKey(apprenticeId)) as Entry[] | undefined) ?? [];
    return history.toSorted((a, b) => a.issuedAt - b.issuedAt);
  }
  const [ids, marks] = await redis
    .pipeline()
    .zrange<string[]>(historyKey(apprenticeId), 0, -1)
    .hgetall<Record<string, Marks>>(marksKey(apprenticeId))
    .exec();
  return ids.flatMap((assessmentId) => (marks?.[assessmentId] ? { assessmentId, marks: marks[assessmentId] } : []));
}

/** Notes that this trainee has begun an assessment, and returns the id of their last one, if any. */
export async function recordVisit(apprenticeId: string, assessmentId: string): Promise<string | null> {
  const key = `last-assessment:${apprenticeId}`;
  const last = await read<string>(key);
  await write(key, assessmentId);
  return last;
}

/** Lets a browser send one rush an hour, and everyone together a few a minute and a day. Browser ids are easy to reset. */
export async function claimRush(apprenticeId: string, now = Date.now()): Promise<RushClaim> {
  const { perBrowserSeconds, everyone } = LIMITS;
  const mine = `rush:${apprenticeId}`;
  if (!(await claim(mine, perBrowserSeconds, now))) return "already sent";
  const isAllowed =
    (await count(`rushes:minute:${Math.floor(now / 60_000)}`, 60)) <= everyone.perMinute &&
    (await count(`rushes:day:${new Date(now).toISOString().slice(0, 10)}`, ONE_DAY)) <= everyone.perDay;
  if (isAllowed) return "granted";
  await release(mine); // they never got their rush
  return "too many";
}

/** True for the first to ask, until it expires. */
async function claim(key: string, seconds: number, now: number): Promise<boolean> {
  if (redis) return (await redis.set(key, 1, { nx: true, ex: seconds })) === "OK";
  if (((memory().get(key) as number | undefined) ?? 0) > now) return false;
  memory().set(key, now + seconds * 1000);
  return true;
}

async function release(key: string): Promise<void> {
  if (redis) await redis.del(key);
  else memory().delete(key);
}

async function count(key: string, seconds: number): Promise<number> {
  if (redis) return (await redis.pipeline().incr(key).expire(key, seconds).exec<[number, number]>())[0];
  const total = ((memory().get(key) as number | undefined) ?? 0) + 1;
  memory().set(key, total);
  return total;
}

const admittedKey = (lane: string) => `${lane}:admitted`;

/** Notes that a decoy was let in. It's kept by id, so a retry doesn't count it twice. */
export async function countDecoy(lane: string, decoyId: string): Promise<void> {
  const key = admittedKey(lane);
  if (redis) await redis.pipeline().sadd(key, decoyId).expire(key, FIVE_MINUTES).exec();
  else memory().set(key, new Set(memory().get(key) as Set<string> | undefined).add(decoyId));
}

/** How many of a rush's decoys have been let in. */
export async function countAdmitted(lane: string): Promise<number> {
  return sizeOfSet(admittedKey(lane));
}
