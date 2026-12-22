import type { AudioClassifier } from "@mediapipe/tasks-audio";
import { type Hearing, judgeSound, UNVERIFIED } from "./laughter";
import { withoutFalseAlarms } from "./mediapipe";

// YAMNet names everyday sounds, and runs inside the browser. No sound is ever sent.
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-audio@1.5.0/wasm"; // same version as package.json
const MODEL_URL = "/models/yamnet.tflite";
const SAMPLE_RATE = 16_000; // what YAMNet was trained on
const PATIENCE_MS = 10_000;

let loading: Promise<AudioClassifier> | null = null;

/** Loads the sound model once. Call it early: it's a few megabytes. */
export function loadSoundModel(): Promise<AudioClassifier> {
  loading ??= load().catch((error) => {
    loading = null; // so the next take can try again
    throw error;
  });
  return loading;
}

async function load(): Promise<AudioClassifier> {
  const { AudioClassifier, FilesetResolver } = await import("@mediapipe/tasks-audio");
  const files = await FilesetResolver.forAudioTasks(WASM_URL);
  return withoutFalseAlarms(() => AudioClassifier.createFromModelPath(files, MODEL_URL));
}

/** Decides whether a finished take was a laugh. If it can't tell, it says so; it never stops the assessment. */
export async function listenForLaughter(recording: Blob | null): Promise<Hearing> {
  if (!recording) return UNVERIFIED;
  const tooSlow = new Promise<Hearing>((resolve) => setTimeout(() => resolve(UNVERIFIED), PATIENCE_MS));
  return Promise.race([classify(recording), tooSlow]).catch(() => UNVERIFIED);
}

async function classify(recording: Blob): Promise<Hearing> {
  const model = await loadSoundModel();
  // Decoding also converts to the sample rate asked for here.
  const context = new OfflineAudioContext(1, SAMPLE_RATE, SAMPLE_RATE);
  const sound = await context.decodeAudioData(await recording.arrayBuffer());
  const seconds = model.classify(sound.getChannelData(0), SAMPLE_RATE);
  return judgeSound(seconds.map((second) => second.classifications[0].categories));
}
