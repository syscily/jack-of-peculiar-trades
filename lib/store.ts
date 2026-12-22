import { Redis } from "@upstash/redis";
import type { Strategy } from "./assignment";
import type { Assessment, Research, StepStatus, StepStatuses } from "./types";

/*
 * Everything the guild remembers. Uses Upstash Redis when its env vars are set,
 * and plain memory otherwise. Memory is fine for `pnpm dev`, but on Vercel each
 * server instance has its own, so deploys need Redis.
 *
 * Each record is a hash, and every write sets only its own fields, so two
 * writers can't undo each other's work.
 */

type Fields = Record<string, unknown>;

const ONE_DAY = 60 * 60 * 24;

const hasRedis = Boolean(process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL);
const redis = hasRedis ? Redis.fromEnv() : null;

// Next.js may load this module more than once in dev, so memory lives on globalThis.
const shared = globalThis as { __guildMemory?: Map<string, Fields> };

function memory(): Map<string, Fields> {
  if (process.env.VERCEL) throw new Error("The guild has no filing cabinet: add Upstash Redis to this Vercel project.");
  return (shared.__guildMemory ??= new Map());
}

async function write(key: string, fields: Fields, keepSeconds = ONE_DAY): Promise<void> {
  if (redis) {
    await redis.multi().hset(key, box(fields)).expire(key, keepSeconds).exec();
  } else {
    memory().set(key, { ...memory().get(key), ...fields });
  }
}

async function read<T extends Fields>(key: string): Promise<T | null> {
  if (redis) {
    const row = await redis.hgetall<Boxed>(key);
    return row && (unbox(row) as T);
  }
  return (memory().get(key) as T | undefined) ?? null;
}

// The Redis client hands decimals back as strings ("0.96"), so each value travels inside an array.
type Boxed = Record<string, [unknown]>;

function box(fields: Fields): Boxed {
  return Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, [value]]));
}

function unbox(row: Boxed): Fields {
  return Object.fromEntries(Object.entries(row).map(([name, [value]]) => [name, value]));
}

export async function saveAssessment(assessmentId: string, fields: Partial<Assessment>): Promise<void> {
  await write(`assessment:${assessmentId}`, fields);
}

export async function getAssessment(assessmentId: string): Promise<Assessment | null> {
  return read<Assessment>(`assessment:${assessmentId}`);
}

export async function saveStepStatus(assessmentId: string, stepId: string, status: StepStatus): Promise<void> {
  await write(`steps:${assessmentId}`, { [stepId]: status });
}

export async function getStepStatuses(assessmentId: string): Promise<StepStatuses> {
  return (await read<StepStatuses>(`steps:${assessmentId}`)) ?? {};
}

/** Filed under the assessment's id, so a retried step can't count the same attempt twice. */
export async function saveImprovement(strategy: Strategy, assessmentId: string, improvement: number): Promise<void> {
  await write(`research:${strategy}`, { [assessmentId]: improvement }, 90 * ONE_DAY);
}

export async function getResearch(): Promise<Research> {
  const summarize = async (strategy: Strategy) => {
    const improvements = Object.values((await read<Record<string, number>>(`research:${strategy}`)) ?? {});
    const total = improvements.reduce((sum, improvement) => sum + improvement, 0);
    return { attempts: improvements.length, average: total / (improvements.length || 1) };
  };
  const [opposite, more] = await Promise.all([summarize("opposite"), summarize("more")]);
  return { opposite, more };
}

/** Notes that this apprentice has been here, and says whether it was their first time. */
export async function isFirstVisit(apprenticeId: string): Promise<boolean> {
  const key = `apprentice:${apprenticeId}`;
  const seen = await read(key);
  await write(key, { lastSeenAt: new Date().toISOString() });
  return seen === null;
}
