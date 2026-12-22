import type { FaceLandmarker } from "@mediapipe/tasks-vision";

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

  // MediaPipe reports even good news through console.error, and keeps whichever one it finds while
  // loading. Lend it one that sends its "INFO" lines to console.info, then put the real one back.
  const consoleError = console.error;
  console.error = (...args: unknown[]) =>
    String(args[0]).startsWith("INFO:") ? console.info(...args) : consoleError(...args);
  try {
    return await FaceLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
      runningMode: "VIDEO",
      outputFaceBlendshapes: true,
    });
  } finally {
    console.error = consoleError;
  }
}

/** How much the face in the video is smiling, from 0 to 1, or null if there's no face. */
export function readSmile(model: FaceLandmarker, video: HTMLVideoElement): number | null {
  const face = model.detectForVideo(video, performance.now()).faceBlendshapes[0];
  if (!face) return null;
  const amount = (name: string) => face.categories.find((c) => c.categoryName === name)?.score ?? 0;
  return Math.round(((amount("mouthSmileLeft") + amount("mouthSmileRight")) / 2) * 100) / 100;
}
