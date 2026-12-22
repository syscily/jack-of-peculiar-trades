import { FRAME_MS, type Frame, measureFrame } from "./audio";

/** An open microphone. It is only ever listened to, never recorded. */
export type Microphone = {
  /** Collects readings for a while, reporting each one as it happens. */
  listen: (ms: number, onFrame?: (frame: Frame) => void) => Promise<Frame[]>;
  close: () => void;
};

/** Must be called from a click, or browsers may refuse to start the audio. */
export async function openMicrophone(): Promise<Microphone> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("This browser can't use a microphone here. The guild suggests a recent Chrome, Firefox or Safari.");
  }

  const context = new AudioContext();
  let stream: MediaStream;
  try {
    // Without the browser's voice clean-up, which flattens a good laugh.
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch (error) {
    void context.close();
    throw new Error(explain(error));
  }
  await context.resume();

  const analyser = context.createAnalyser();
  analyser.fftSize = 2048; // about 43 ms of sound, close to one frame
  context.createMediaStreamSource(stream).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);

  return {
    listen: (ms, onFrame) =>
      new Promise((resolve) => {
        const frames: Frame[] = [];
        const timer = setInterval(() => {
          analyser.getFloatTimeDomainData(samples);
          const frame = measureFrame(samples);
          frames.push(frame);
          onFrame?.(frame);
        }, FRAME_MS);
        setTimeout(() => {
          clearInterval(timer);
          resolve(frames);
        }, ms);
      }),
    close: () => {
      stream.getTracks().forEach((track) => track.stop());
      if (context.state !== "closed") void context.close();
    },
  };
}

function explain(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError") {
    return "The guild can't hear you: the microphone was declined, which is entirely your right. To be assessed, allow it in your browser's site settings and press Start again.";
  }
  if (name === "NotFoundError") return "The guild found no microphone. It assesses by ear, so one is required.";
  return "The microphone wouldn't start. Please press Start again.";
}
