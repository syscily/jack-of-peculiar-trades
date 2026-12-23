import { describe, expect, it } from "vitest";
import { compare, letterGrade, marksFor, percentOf } from "@/lib/report-card";

describe("letterGrade", () => {
  it.each([
    [100, "A+"], [97, "A+"], [96, "A"], [93, "A"], [92, "A-"], [90, "A-"],
    [89, "B+"], [87, "B+"], [86, "B"], [83, "B"], [82, "B-"], [80, "B-"],
    [79, "C+"], [77, "C+"], [76, "C"], [73, "C"], [72, "C-"], [70, "C-"],
    [69, "D"], [60, "D"], [59, "F"], [0, "F"],
  ])("%i is %s", (percent, letter) => {
    expect(letterGrade(percent)).toBe(letter);
  });
});

it("grades each subject on its own percentage, to the nearest whole one", () => {
  expect(percentOf(70, 70)).toBe(100);
  expect(percentOf(65, 70)).toBe(93); // 92.86
  expect(percentOf(16, 30)).toBe(53);
  expect(percentOf(0, 30)).toBe(0);
});

it("gives out of 70 for the face and out of 30 for the laugh", () => {
  expect(marksFor({ maxSmile: 0.1, laughCertainty: 1, deadpanScore: 0.93 })).toEqual({ overall: 93, straightFace: 63, laughter: 30 });
});

describe("compare", () => {
  const first = { overall: 78, straightFace: 56, laughter: 22 };
  const second = { overall: 94, straightFace: 64, laughter: 30 };

  it("has nothing to say about a first assessment, not even that it's a best", () => {
    expect(compare(first, [])).toBeNull();
  });

  it("compares subjects with the last assessment, and the total with the first", () => {
    const now = { overall: 92, straightFace: 70, laughter: 22 };
    expect(compare(now, [first, first, second])).toEqual({
      isBest: false,
      summary: "Assessment #4. Up 14 points since your first.",
      sinceLast: { straightFace: "↑ +6", laughter: "↓ −8" },
    });
  });

  it("says when nothing has changed", () => {
    expect(compare(first, [first])).toMatchObject({
      sinceLast: { straightFace: "= same", laughter: "= same" },
      summary: "Assessment #2. Level with your first.",
    });
  });

  it("counts down as well as up, and one point is one point", () => {
    expect(compare({ ...first, overall: 77 }, [first])?.summary).toBe("Assessment #2. Down 1 point since your first.");
  });

  it("calls it a best only when it beats every one before, not just the last", () => {
    expect(compare({ ...first, overall: 95 }, [second, first])?.isBest).toBe(true);
    expect(compare({ ...first, overall: 90 }, [second, first])?.isBest).toBe(false);
    expect(compare({ ...first, overall: 94 }, [second, first])?.isBest).toBe(false);
  });
});
