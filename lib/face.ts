import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import { withoutFalseAlarms } from "./mediapipe";

// Google's face model runs inside the browser. Only the model is downloaded; no picture is ever sent.
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm"; // same version as package.json
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

let loading: Promise<FaceLandmarker> | null = null;

/** Loads the face model once. Call it early: it's a few megabytes. */
export function loadFaceModel(): Promise<FaceLandmarker> {
  loading ??= load().catch((error) => {
    loading = null; // so the next Start can try again
    throw error;
  });
  return loading;
}

async function load(): Promise<FaceLandmarker> {
  const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const files = await FilesetResolver.forVisionTasks(WASM_URL);
  return withoutFalseAlarms(() =>
    FaceLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
      runningMode: "VIDEO",
      outputFaceBlendshapes: true,
    }),
  );
}

/** Which of the model's 478 points the camera panel marks. */
const LANDMARKS = {
  eyeA: 33,
  eyeB: 263,
  nose: 1,
  lips: 13,
  lowerLip: 14,
  cornerA: 61,
  cornerB: 291,
  sideA: 234,
  sideB: 454,
};

/** From 0 to 1 across the picture, and down it. */
export type Point = { x: number; y: number };
export type Face = Record<keyof typeof LANDMARKS, Point>;

/** How much the face in the video is smiling and how open its mouth is, both from 0 to 1, and where it is. Null if there's no face. */
export function readFace(model: FaceLandmarker, video: HTMLVideoElement): { smile: number; mouth: number; face: Face } | null {
  const { faceBlendshapes, faceLandmarks } = model.detectForVideo(video, performance.now());
  const [shapes] = faceBlendshapes;
  const [points] = faceLandmarks;
  if (!shapes || !points) return null;
  const amount = (name: string) => shapes.categories.find((c) => c.categoryName === name)?.score ?? 0;
  const places = Object.entries(LANDMARKS).map(([name, i]) => [name, { x: points[i].x, y: points[i].y }]);
  return {
    smile: Math.round(((amount("mouthSmileLeft") + amount("mouthSmileRight")) / 2) * 100) / 100,
    mouth: Math.round(amount("jawOpen") * 100) / 100,
    face: Object.fromEntries(places) as Face,
  };
}
