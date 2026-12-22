import { Redis } from "@upstash/redis";
import type { Assessment, StepStatus, StepStatuses } from "./types";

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

async function write(key: string, fields: Fields): Promise<void> {
  if (redis) {
    await redis.pipeline().hset(key, box(fields)).expire(key, ONE_DAY).exec();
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

/** Notes that this apprentice has begun an assessment, and returns the id of their last one, or null if this is the first. */
export async function recordVisit(apprenticeId: string, assessmentId: string): Promise<string | null> {
  const key = `apprentice:${apprenticeId}`;
  const last = await read<{ assessmentId?: string }>(key);
  await write(key, { assessmentId });
  return last?.assessmentId ?? null;
}
