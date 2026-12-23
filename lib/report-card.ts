import { facePoints, laughPoints } from "./scoring";
import type { Assessment, Marks } from "./types";

/** The lowest percentage that earns each letter. */
const SCALE = [
  [97, "A+"],
  [93, "A"],
  [90, "A-"],
  [87, "B+"],
  [83, "B"],
  [80, "B-"],
  [77, "C+"],
  [73, "C"],
  [70, "C-"],
  [60, "D"],
] as const;

export function letterGrade(percent: number): string {
  return SCALE.find(([lowest]) => percent >= lowest)?.[1] ?? "F";
}

/** To the nearest whole one, as a teacher would. */
export function percentOf(points: number, outOf: number): number {
  return Math.round((points / outOf) * 100);
}

type Measured = Required<Pick<Assessment, "maxSmile" | "laughCertainty" | "deadpanScore">>;

/** The points on the card. */
export function marksFor({ maxSmile, laughCertainty, deadpanScore }: Measured): Marks {
  return {
    overall: Math.round(deadpanScore * 100),
    straightFace: facePoints(maxSmile),
    laughter: laughPoints(laughCertainty),
  };
}

export type Comparison = {
  isBest: boolean;
  summary: string;
  sinceLast: { straightFace: string; laughter: string };
};

/** Compares an assessment with the same apprentice's earlier ones, oldest first. Null on a first assessment. */
export function compare(now: Marks, earlier: Marks[]): Comparison | null {
  const first = earlier.at(0);
  const last = earlier.at(-1);
  if (!first || !last) return null;
  return {
    isBest: earlier.every(({ overall }) => now.overall > overall),
    summary: `Assessment #${earlier.length + 1}. ${sinceFirst(now.overall - first.overall)} your first.`,
    sinceLast: {
      straightFace: change(now.straightFace - last.straightFace),
      laughter: change(now.laughter - last.laughter),
    },
  };
}

function change(points: number): string {
  if (points === 0) return "= same";
  return points > 0 ? `↑ +${points}` : `↓ −${-points}`;
}

function sinceFirst(points: number): string {
  if (points === 0) return "Level with";
  const size = Math.abs(points);
  return `${points > 0 ? "Up" : "Down"} ${size} point${size === 1 ? "" : "s"} since`;
}
