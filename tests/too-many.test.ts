import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { reportLaugh, startAssessment } from "@/lib/guild-api";
import { REFUSALS } from "@/lib/rush";
import type { LaughReport } from "@/lib/types";

const TOO_MANY = "The Lab has admitted you several times already. Please return in a few minutes.";
const STUCK = "The Lab's door is stuck. Please try again in a moment.";
const NEW = { smiledLastTime: false, midPractice: false };

const fetchMock = vi.fn();
const answer = (status: number, body: string) => fetchMock.mockImplementation(async () => new Response(body, { status }));

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock.mockReset());
  vi.stubGlobal("localStorage", { getItem: () => "me", setItem: () => {} });
});
afterEach(() => vi.unstubAllGlobals());

describe("too many sessions", () => {
  it.each([
    ["a page", "<html>Too Many Requests</html>"],
    ["nothing", ""],
    ["JSON of its own", '{"error":{"code":"429","message":"Too Many Requests"}}'],
  ])("says so in the Lab's words when the firewall answers with %s, and asks only once", async (_, body) => {
    answer(429, body);
    await expect(startAssessment(NEW)).rejects.toThrow(TOO_MANY);
    await expect(startAssessment(NEW, true)).rejects.toThrow(TOO_MANY);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("leaves the Lab's own refusal of a rush alone", async () => {
    answer(429, JSON.stringify({ error: REFUSALS["already sent"] }));
    await expect(startAssessment(NEW, true)).rejects.toThrow(REFUSALS["already sent"]);
  });

  it("treats anything else as before", async () => {
    answer(500, "oops");
    await expect(startAssessment(NEW)).rejects.toThrow(STUCK);
    answer(400, JSON.stringify({ error: "The Lab could not make out who you are." }));
    await expect(startAssessment(NEW)).rejects.toThrow("could not make out");
    answer(429, "");
    await expect(reportLaugh("a", {} as LaughReport)).rejects.toThrow(STUCK);
  });
});
