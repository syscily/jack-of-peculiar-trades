import { rms, toDb } from "./audio";

/*
 * Browser-only: asks for the microphone, records with MediaRecorder, and shows
 * a live level via Web Audio. The recording is decoded to raw samples in the
 * page and measured by lib/audio.ts. Audio is never uploaded.
 */

export type Recording = {
  /** Stops and returns the raw samples of the whole take. */
  stop: () => Promise<{ samples: Float32Array; sampleRate: number }>;
  /** Stops and throws everything away. */
  cancel: () => void;
};

export class MicrophoneError extends Error {}

export async function startRecording(onLevel: (db: number) => void): Promise<Recording> {
  const stream = await openMicrophone();
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 2048;
  context.createMediaStreamSource(stream).connect(analyser);

  const frame = new Float32Array(analyser.fftSize);
  let raf = 0;
  const meter = () => {
    analyser.getFloatTimeDomainData(frame);
    onLevel(toDb(rms(frame)));
    raf = requestAnimationFrame(meter);
  };
  meter();

  const chunks: Blob[] = [];
  const recorder = new MediaRecorder(stream);
  recorder.ondataavailable = (e) => chunks.push(e.data);
  recorder.start();

  const release = () => {
    cancelAnimationFrame(raf);
    stream.getTracks().forEach((track) => track.stop());
  };

  return {
    stop: async () => {
      const stopped = new Promise((resolve) => (recorder.onstop = resolve));
      recorder.stop();
      await stopped;
      release();
      const audio = await context.decodeAudioData(await new Blob(chunks).arrayBuffer());
      await context.close();
      return { samples: audio.getChannelData(0), sampleRate: audio.sampleRate };
    },
    cancel: () => {
      if (recorder.state !== "inactive") recorder.stop();
      release();
      void context.close();
    },
  };
}

async function openMicrophone(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    throw new MicrophoneError("This browser can't record audio. The guild suggests a recent Chrome, Firefox or Safari.");
  }
  try {
    // Turn off the browser's "helpful" processing: it would flatten loudness and eat the gasp.
    return await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch (error) {
    const name = error instanceof DOMException ? error.name : "";
    if (name === "NotAllowedError" || name === "SecurityError") {
      throw new MicrophoneError(
        "The guild can't hear you: microphone access was declined. That's entirely your right. To be assessed, allow the microphone in your browser's site settings and try again.",
      );
    }
    if (name === "NotFoundError") {
      throw new MicrophoneError("No microphone found. The guild assesses by ear only, so one is required.");
    }
    throw new MicrophoneError("The microphone wouldn't start. Try again, or try another browser.");
  }
}
