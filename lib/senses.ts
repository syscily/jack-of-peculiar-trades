import { FRAME_MS, type Frame, measureFrame } from "./audio";
import { loadFaceModel, readSmile } from "./face";
import type { SmileReading } from "./smile";

export type Moment = { frame: Frame; smile: number | null };
export type Take = { frames: Frame[]; smileTimeline: SmileReading[] };

/** An open camera and microphone. Nothing they pick up is ever sent. */
export type Senses = {
  /** Takes readings for a while, reporting each one as it happens, along with the take so far. */
  observe: (ms: number, onMoment: (moment: Moment, soFar: Take) => void) => Promise<Take>;
  /** Holds on to the sound until stopped, so it can be classified. Null if this browser can't. */
  recordSound: () => () => Promise<Blob | null>;
  close: () => void;
};

/** Must be called from a click, or browsers may refuse to start the audio. */
export async function openSenses(video: HTMLVideoElement): Promise<Senses> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Sample rejected: this browser can't use a camera here. The Lab suggests a recent Chrome, Firefox or Safari.");
  }

  const context = new AudioContext();
  let stream: MediaStream | null = null;
  const close = () => {
    stream?.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
    if (context.state !== "closed") void context.close();
  };

  try {
    stream = await askForDevices();
    const model = await loadFaceModel().catch(() => {
      throw new Error("The Lab's smile detector couldn't be reached. Check your connection and begin again.");
    });
    await context.resume();
    video.srcObject = stream;
    await video.play();
    readSmile(model, video); // the first look is slow, so take it before the clock starts

    const analyser = context.createAnalyser();
    analyser.fftSize = 2048; // about 43 ms of sound, close to one frame
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);

    const observe: Senses["observe"] = (ms, onMoment) =>
      new Promise((resolve) => {
        const take: Take = { frames: [], smileTimeline: [] };
        const startedAt = performance.now();
        let smile: number | null = null;

        const timer = setInterval(() => {
          const atMs = Math.round(performance.now() - startedAt);
          if (atMs >= ms) {
            clearInterval(timer);
            resolve(take);
            return;
          }
          analyser.getFloatTimeDomainData(samples);
          const frame = measureFrame(samples, context.sampleRate);
          // Looking is slower than listening, so look every other time.
          if (take.frames.length % 2 === 0) {
            smile = readSmile(model, video);
            if (smile !== null) take.smileTimeline.push({ atMs, smile });
          }
          take.frames.push(frame);
          onMoment({ frame, smile }, take);
        }, FRAME_MS);
      });

    const microphone = new MediaStream(stream.getAudioTracks());
    const recordSound: Senses["recordSound"] = () => {
      try {
        const recorder = new MediaRecorder(microphone);
        const finished = new Promise<Blob>((resolve) => {
          recorder.ondataavailable = (event) => resolve(event.data);
        });
        recorder.start();
        return () => {
          recorder.stop();
          return finished;
        };
      } catch {
        return async () => null;
      }
    };

    return { observe, recordSound, close };
  } catch (error) {
    close();
    throw error;
  }
}

async function askForDevices(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
      // Without the browser's voice clean-up, which flattens a good laugh.
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch (error) {
    throw new Error(explain(error));
  }
}

function explain(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError") {
    return "Sample rejected: camera or microphone access was declined, which is entirely your right. To run a trial, allow both in your browser's site settings and begin again.";
  }
  if (name === "NotFoundError") {
    return "Sample rejected: the Lab needs both a camera and a microphone, and couldn't find one of them.";
  }
  if (name === "NotReadableError") {
    return "Sample rejected: your camera or microphone is busy in another app. Close it there and begin again.";
  }
  return "Sample rejected: the camera and microphone wouldn't start. Please begin again.";
}
