import type { AudioClassifier } from "@mediapipe/tasks-audio";
import { type Hearing, judgeSound, UNVERIFIED } from "./laughter";
import { withoutFalseAlarms } from "./mediapipe";

// YAMNet names everyday sounds, and runs inside the browser. No sound is ever sent.
// Later releases, from 1.2.0 to 1.5.0 at least, don't load in Safari, and so not on an iPhone: they need WebAssembly's
// promise integration, and 1.5.0 relaxed SIMD too.
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-audio@1.1.1/wasm"; // same version as package.json
const MODEL_URL = "/models/yamnet.tflite";
const SAMPLE_RATE = 16_000; // what YAMNet was trained on
const PATIENCE_MS = 10_000;

let loading: Promise<AudioClassifier> | null = null;
let isLoaded = false;

/** Loads the sound model once. Call it early: it's a few megabytes. */
export function loadSoundModel(): Promise<AudioClassifier> {
  loading ??= load().catch((error) => {
    loading = null; // so the next take can try again
    warn(`it didn't load (${error})`);
    throw error;
  });
  return loading;
}

async function load(): Promise<AudioClassifier> {
  const { AudioClassifier, FilesetResolver } = await import("@mediapipe/tasks-audio");
  const files = await FilesetResolver.forAudioTasks(WASM_URL);
  const model = await withoutFalseAlarms(() => AudioClassifier.createFromModelPath(files, MODEL_URL));
  isLoaded = true;
  return model;
}

/** For whoever is looking for the reason in the browser's console. */
function warn(reason: string) {
  console.warn(`Ear model: ${reason}.`);
}

/** Call it when a trial begins. The trial doesn't wait. */
export function warnIfStillLoading() {
  if (loading && !isLoaded) warn("not ready as the trial begins. It's still loading");
}

/** Decides whether a finished take was a laugh. If it can't tell, it says so; it never stops the assessment. */
export async function listenForLaughter(recording: Blob | null): Promise<Hearing> {
  if (!recording) return unverified("this browser made no recording");
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooSlow = new Promise<Hearing>((resolve) => {
    timer = setTimeout(() => {
      resolve(unverified(`${isLoaded ? "classifying" : "loading"} took more than ${PATIENCE_MS / 1000} s`));
    }, PATIENCE_MS);
  });
  try {
    return await Promise.race([classify(recording), tooSlow]);
  } catch (error) {
    return unverified(`the ${recording.type || "unnamed"} recording, ${recording.size} bytes, couldn't be classified (${error})`);
  } finally {
    clearTimeout(timer);
  }
}

function unverified(reason: string): Hearing {
  warn(`UNVERIFIED, so this trial goes by loudness alone: ${reason}`);
  return UNVERIFIED;
}

async function classify(recording: Blob): Promise<Hearing> {
  const model = await loadSoundModel();
  // Decoding also converts to the sample rate asked for here.
  const context = new OfflineAudioContext(1, SAMPLE_RATE, SAMPLE_RATE);
  const sound = await context.decodeAudioData(await recording.arrayBuffer());
  const seconds = model.classify(sound.getChannelData(0), SAMPLE_RATE);
  if (seconds.length === 0) return unverified(`it found nothing to classify in ${sound.duration.toFixed(1)} s of sound`);
  return judgeSound(seconds.map((second) => second.classifications[0].categories));
}
