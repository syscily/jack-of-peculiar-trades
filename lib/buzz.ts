const BUZZ_S = 0.3;
const VOLUME = 0.15;
/** Low, but not too low for a laptop's speakers. */
const PITCH_HZ = 220;

/**
 * One short buzz, or silence if the browser won't have it. The Lab doesn't insist. Never call it during a recording:
 * the microphone would hear it, and it would count towards the laugh.
 */
export function buzz(): void {
  try {
    if (!navigator.userActivation?.hasBeenActive) return;
    const context = new AudioContext();
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.type = "square";
    tone.frequency.value = PITCH_HZ;
    volume.gain.value = VOLUME;
    tone.connect(volume).connect(context.destination);
    tone.onended = () => void context.close().catch(() => {});
    void context.resume().catch(() => {});
    tone.start();
    tone.stop(context.currentTime + BUZZ_S);
  } catch {
    // The lamp says it too.
  }
}
