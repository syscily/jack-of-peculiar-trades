import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReportCard } from "@/components/Certificate";
import { panelChair } from "@/inngest/functions/panel-chair";
import type { Attempt } from "@/lib/assignment";
import { marksFor } from "@/lib/report-card";
import { deadpanScore } from "@/lib/scoring";
import { type Situation, situationOf, STAMPS } from "@/lib/situation";
import { SMILE_THRESHOLD } from "@/lib/smile";
import { saveAssessment, saveToHistory } from "@/lib/store";
import type { Marks } from "@/lib/types";
import { OBSERVATIONS, progressLine, writeVerdict } from "@/lib/verdict";

const TRIALS: Record<Situation, { maxSmile: number; laughCertainty: number }> = {
  "held, strong laugh": { maxSmile: 0.1, laughCertainty: 1 },
  "held, weak laugh": { maxSmile: 0.1, laughCertainty: 0.6 },
  smiled: { maxSmile: 0.7, laughCertainty: 1 },
};
const situations = Object.keys(TRIALS) as Situation[];
const scored = (overall: number): Marks => ({ overall, straightFace: 0, laughter: 0 });
/** Enough earlier sessions with the same score that there's nothing to say about progress. */
const sessions = (count: number, overall = 90) => Array.from({ length: count }, () => scored(overall));
const noteFor = (situation: Situation, earlier: Marks[] = [], maxSmileAtMs = 2340) =>
  writeVerdict({ ...TRIALS[situation], maxSmileAtMs, marks: scored(90), earlier });
const observed = (situation: Situation) => OBSERVATIONS[situation].map((line) => line.replace("<t>", "2.3"));

describe("situationOf", () => {
  it.each(situations)("knows a trial that was: %s", (situation) => {
    expect(situationOf(TRIALS[situation])).toBe(situation);
  });

  it("calls it a smile from the threshold up, however good the laugh", () => {
    expect(situationOf({ maxSmile: SMILE_THRESHOLD, laughCertainty: 1 })).toBe("smiled");
    expect(situationOf({ maxSmile: SMILE_THRESHOLD - 0.01, laughCertainty: 1 })).toBe("held, strong laugh");
  });

  it("calls it a strong laugh from 27 of 30 points, the lowest A-", () => {
    expect(situationOf({ maxSmile: 0, laughCertainty: 27 / 30 })).toBe("held, strong laugh");
    expect(situationOf({ maxSmile: 0, laughCertainty: 26 / 30 })).toBe("held, weak laugh");
  });
});

describe("the Board's observation", () => {
  it.each(situations)("goes round its own pool, once each, when: %s", (situation) => {
    const pool = observed(situation);
    const notes = Array.from({ length: pool.length + 1 }, (_, count) => noteFor(situation, sessions(count)));
    expect(notes).toEqual([...pool, pool[0]]);
    expect(new Set(pool).size).toBe(pool.length);
  });

  it("gives the time of the smile in seconds, to one decimal", () => {
    expect(noteFor("smiled", [], 2340)).toContain("at 2.3 s.");
    expect(noteFor("smiled", [], 3000)).toContain("at 3.0 s.");
    expect(noteFor("smiled", [], 0)).toContain("at 0.0 s.");
  });
});

describe("the progress line", () => {
  it("isn't there without an earlier session, or when the score is the same", () => {
    expect(progressLine(scored(90), [])).toBeNull();
    expect(progressLine(scored(90), sessions(1))).toBeNull();
    expect(noteFor("held, strong laugh")).toBe(observed("held, strong laugh")[0]);
  });

  it("puts a personal best before how far up it is", () => {
    expect(progressLine(scored(91), [scored(80), scored(90)])).toBe("A personal best. The Board marks the occasion by not reacting.");
  });

  it("counts up and down from the last session, and one point is one point", () => {
    const up = "since your last session. The Board noticed, and will not make a fuss about it.";
    const down = "The Board assumes the instruments were having a day.";
    expect(progressLine(scored(85), [scored(95), scored(80)])).toBe(`Up 5 points ${up}`);
    expect(progressLine(scored(81), [scored(95), scored(80)])).toBe(`Up 1 point ${up}`);
    expect(progressLine(scored(85), [scored(95)])).toBe(`Down 10 points. ${down}`);
    expect(progressLine(scored(94), [scored(95)])).toBe(`Down 1 point. ${down}`);
  });

  it("follows the observation", () => {
    expect(noteFor("smiled", sessions(1, 95))).toBe(
      `${observed("smiled")[1]} Down 5 points. The Board assumes the instruments were having a day.`,
    );
  });
});

describe("a smile in Trial 2", () => {
  const cardFor = (situation: Situation, attempt?: Attempt) => {
    const assessment = { assessmentId: "a", status: "issued" as const, ...TRIALS[situation], deadpanScore: 1, verdict: "Well done.", attempt };
    return renderToStaticMarkup(createElement(ReportCard, { assessment, earlier: [] })).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
  };
  const held: Attempt = { after: 1500, reached: true, smiledAtMs: null, hit: true };
  const smiled: Attempt = { ...held, smiledAtMs: 800, hit: false };
  const stampOf = (situation: Situation) => `LWS Lab ${STAMPS[situation].join(" ")}`;
  const straightFaced = situations.filter((name) => name !== "smiled");

  it.each(straightFaced)("makes them a trainee, and the note says why, after: %s", (situation) => {
    for (const smiledAtMs of [800, 0]) {
      const card = cardFor(situation, { ...smiled, smiledAtMs });
      expect(card).toContain(stampOf("smiled"));
      expect(card).not.toContain(stampOf(situation));
      expect(card).toContain(`Well done. Then came Trial 2. A smile was detected at ${smiledAtMs ? "0.8" : "0.0"} s. The Board has reopened the file.`);
    }
  });

  it.each(straightFaced)("is the only thing in it that does: %s", (situation) => {
    for (const attempt of [undefined, held, { ...held, reached: false, hit: false }]) {
      const card = cardFor(situation, attempt);
      expect(card).toContain(stampOf(situation));
      expect(card).not.toContain("Then came Trial 2");
    }
  });

  it("changes nothing if Trial 1 had one already, and never the grades", () => {
    expect(cardFor("smiled", smiled)).toBe(cardFor("smiled"));
    const gradesIn = (card: string) => card.slice(0, card.indexOf("Review Board notes"));
    expect(gradesIn(cardFor("held, strong laugh", smiled))).toBe(gradesIn(cardFor("held, strong laugh")));
  });
});

describe("the chair, and the stamp", () => {
  const ask = (assessmentId: string, trial: object) =>
    (panelChair as unknown as { fn: (context: object) => Promise<string> }).fn({
      event: { data: { assessmentId, ...trial } },
      step: { run: (_: string, work: () => unknown) => work() },
      attempt: 0,
      maxAttempts: 3,
    });

  it.each(situations)("agree, session after session, when: %s", async (situation) => {
    const apprenticeId = crypto.randomUUID();
    const { maxSmile, laughCertainty } = TRIALS[situation];
    const score = deadpanScore(laughCertainty, maxSmile);
    for (const [count, observation] of observed(situation).entries()) {
      const assessmentId = crypto.randomUUID();
      const assessment = { assessmentId, apprenticeId, status: "issued" as const, maxSmile, laughCertainty, maxSmileAtMs: 2340, deadpanScore: score };
      await saveAssessment(assessmentId, assessment);
      const verdict = await ask(assessmentId, TRIALS[situation]);
      expect(verdict).toBe(observation);

      // The same note if it's asked again, even once this session is in the history.
      await saveToHistory(apprenticeId, assessmentId, count, marksFor(assessment));
      expect(await ask(assessmentId, TRIALS[situation])).toBe(verdict);

      const card = renderToStaticMarkup(createElement(ReportCard, { assessment: { ...assessment, verdict }, earlier: [] }));
      const text = card.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
      expect(text).toContain(observation);
      expect(text).toContain(`LWS Lab ${STAMPS[situation].join(" ")}`);
      for (const other of situations.filter((name) => name !== situation)) expect(text).not.toContain(STAMPS[other].join(" "));
    }
  });
});
