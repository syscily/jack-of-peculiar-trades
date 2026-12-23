import { expect, it } from "vitest";
import { placeInLine } from "@/lib/queue";
import type { AssessmentResponse } from "@/lib/types";

const nothingYet: AssessmentResponse = { assessment: null, steps: {}, attempts: {}, listeners: {} };

it("goes from starting, to in line, to expired", () => {
  expect(placeInLine(nothingYet, 1_000)).toBe("starting");
  expect(placeInLine(nothingYet, 10_000)).toBe("in line");
  expect(placeInLine(nothingYet, 60_000)).toBe("in line");
  expect(placeInLine(nothingYet, 64_000)).toBe("expired");
});

it("is patient when the guild can't be reached for a moment", () => {
  expect(placeInLine(null, 10_000)).toBe("in line");
});

it("opens as soon as the panel does, however long that took", () => {
  const opened: AssessmentResponse = { assessment: { assessmentId: "a", status: "waiting" }, steps: {}, attempts: {}, listeners: {} };
  expect(placeInLine(opened, 62_000)).toBe("opened");
});

it("notices when a newer assessment took its place", () => {
  // Only this note was saved: the run never started, so nothing else was.
  const replaced = { assessment: { replaced: true }, steps: {}, attempts: {}, listeners: {} } as AssessmentResponse;
  expect(placeInLine(replaced, 5_000)).toBe("replaced");
});
