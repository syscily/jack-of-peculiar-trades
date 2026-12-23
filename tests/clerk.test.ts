import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NO_CLERK_NEEDED, ONE_CLERK } from "@/inngest/concurrency";
import { functions } from "@/inngest/functions";
import { gradeLaugh } from "@/inngest/functions/grade-laugh";

type Config = { id: string; concurrency?: unknown };

/** What the app tells Inngest about its functions, onFailure ones included. getConfig is internal, so it's only used here. */
function registered(): Config[] {
  const options = { baseUrl: new URL("http://guild/api/inngest"), appPrefix: "" };
  return functions.flatMap((fn) => (fn as unknown as { getConfig: (o: typeof options) => Config[] }).getConfig(options));
}

/** Everything in the store that rewrites an assessment's file, and showStep, which uses it. */
const store = readFileSync("lib/store.ts", "utf8").split("export async function ").slice(1);
const WRITERS = [...store.filter((code) => code.includes("updateFile(")).map((code) => code.split("(")[0]), "showStep"];

/** An onFailure function shares its parent's source file, so only its own code counts. */
const sourceOf = (id: string) =>
  id === "grade-laugh-failure" ? String(gradeLaugh.opts.onFailure) : readFileSync(`inngest/functions/${id}.ts`, "utf8");
const writesTheFile = (id: string) => WRITERS.some((writer) => new RegExp(`\\b${writer}\\b`).test(sourceOf(id)));

describe("one clerk per assessment file", () => {
  it("knows every way to write the file", () => {
    expect(WRITERS).toEqual(["saveAssessment", "saveStepStatus", "saveReadings", "showStep"]);
  });

  it.each(registered())("$id has the clerk, or a reason not to", ({ id, concurrency }) => {
    if (id in NO_CLERK_NEEDED) expect(concurrency).toBeUndefined();
    else expect(concurrency).toEqual(ONE_CLERK);
    expect(writesTheFile(id)).toBe(!(id in NO_CLERK_NEEDED));
  });

  it("has no reasons left over from functions that are gone", () => {
    expect(registered().map(({ id }) => id)).toEqual(expect.arrayContaining(Object.keys(NO_CLERK_NEEDED)));
  });
});
