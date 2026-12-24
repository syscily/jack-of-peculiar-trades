import { type Frame, laughLine } from "./audio";
import type { Face, Point } from "./face";
import { mouthOpening } from "./mouth";
import type { Take } from "./senses";
import { SMILE_THRESHOLD, steady } from "./smile";

/** How many readings the trace shows. At 20 a second, that's the last 3 seconds. */
export const TRACE_POINTS = 60;
/** Half a second: a laugh goes quiet between one "ha" and the next. */
const HA_FRAMES = 10;
/** The mouth is read ten times a second, so this is also half a second: enough to keep the number from flickering. */
const MOUTH_READINGS = 5;

/** What the camera panel says about a trial, while it's being recorded. */
export type LiveSigns = { trace: number[]; isLaughing: boolean; isSmiling: boolean; mouth: number | null };

/** Loudness on the scale of the live reading, from 0 to 1. */
export const levelOf = ({ rmsDb }: Frame) => Math.min(1, Math.max(0, (rmsDb + 60) / 50));

export function liveSigns({ frames, smileTimeline }: Take, roomDb: number): LiveSigns {
  // Steadied as the Review Board does it, so one odd frame doesn't set off the alarm. The newest has no neighbor yet.
  const steadied = steady(smileTimeline.slice(-3)).at(-2);
  return {
    trace: frames.slice(-TRACE_POINTS).map(levelOf),
    isLaughing: frames.slice(-HA_FRAMES).some(({ rmsDb }) => rmsDb >= laughLine(roomDb)),
    isSmiling: steadied !== undefined && steadied.smile >= SMILE_THRESHOLD,
    mouth: mouthOpening(smileTimeline.slice(-MOUTH_READINGS)),
  };
}

type Size = { width: number; height: number };

/** Where a face is on the panel, in pixels. The video is mirrored, and cropped to fill it. */
export function placeFace(face: Face, video: Size, panel: Size): Face {
  const scale = Math.max(panel.width / video.width, panel.height / video.height);
  const place = ({ x, y }: Point): Point => ({
    x: Math.round(panel.width / 2 + (0.5 - x) * video.width * scale),
    y: Math.round(panel.height / 2 + (y - 0.5) * video.height * scale),
  });
  return Object.fromEntries(Object.entries(face).map(([name, point]) => [name, place(point)])) as Face;
}
