/** The specimens, in the order they're shown and played: smiling, talking, then how it's done. */
export const SPECIMENS = ["r1", "r3", "r2"] as const;
export type Specimen = (typeof SPECIMENS)[number];

/** How far a panel has got. Each stage keeps what the one before it showed. */
export const STAGE = { waiting: 0, readings: 1, corners: 2, finding: 3, stamped: 4 } as const;
export type Stage = (typeof STAGE)[keyof typeof STAGE];

export type Scene = {
  /** Whose turn it is. Null before the first and after the last. */
  turn: Specimen | null;
  stages: Record<Specimen, Stage>;
  status: string;
  isAudible: boolean;
};

export const OPENING: Scene = {
  turn: null,
  stages: { r1: STAGE.waiting, r3: STAGE.waiting, r2: STAGE.waiting },
  status: "Each specimen plays its own recording.",
  isAudible: false,
};

export const ENDING: Scene = {
  turn: null,
  stages: { r1: STAGE.stamped, r3: STAGE.stamped, r2: STAGE.stamped },
  status: "Laugh like you mean it. Look like you don’t.",
  isAudible: false,
};

const LAUGH = "/reference-specimen-r1.mp3";
export const RECORDINGS: Record<Specimen, string> = { r1: LAUGH, r3: "/reference-specimen-r3.mp3", r2: LAUGH };

/** The parts of an audio element this needs. */
export type Clip = Pick<HTMLAudioElement, "src" | "play" | "pause" | "duration" | "currentTime" | "volume">;

const VOLUME = 0.6;
/** For each specimen, if its recording can't be played. */
const SILENT_MS = 3000;
/** A clip that hasn't started by now is treated as one that can't. */
const PATIENCE_MS = 4000;
/** When each stage comes, as a share of the clip. The readings start with it. */
const CUES = [
  [STAGE.corners, 0.3],
  [STAGE.finding, 0.45],
  [STAGE.stamped, 0.75],
] as const;

const STATUS: Record<Specimen, string> = {
  r1: "Playing the reference laugh.",
  r3: "Playing: “I AM LAUGHING RIGHT NOW.”",
  r2: "The reference laugh again. Corners level.",
};
const SILENT = "Reference audio unavailable. Shown without it.";

/**
 * Plays each specimen's recording in turn, and says what to show as it goes. Returns a function that stops everything.
 * One audio element plays them all: iPhones only let an element start by itself if a tap has started it before.
 */
export function playComparison(clip: Clip, show: (scene: Scene) => void): () => void {
  let isStopped = false;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  // Once stopped, a wait never ends, so nothing after it runs.
  const wait = (ms: number) => new Promise<void>((resolve) => void timers.add(setTimeout(resolve, ms)));
  const quiet = () => {
    clip.pause();
    clip.currentTime = 0;
  };

  /** How long the recording lasts, once it's playing. Null if it won't. */
  const start = async (recording: string): Promise<number | null> => {
    try {
      quiet();
      if (!clip.src.endsWith(recording)) clip.src = recording;
      clip.volume = VOLUME;
      const isPlaying = await Promise.race([clip.play().then(() => true), wait(PATIENCE_MS).then(() => false)]);
      if (isPlaying && Number.isFinite(clip.duration) && clip.duration > 0) return clip.duration * 1000;
    } catch {
      // Blocked, missing or unplayable. The comparison goes on without it.
    }
    clip.pause();
    return null;
  };

  const run = async () => {
    const stages = { ...OPENING.stages };
    for (const turn of SPECIMENS) {
      show({ turn, stages: { ...stages }, status: STATUS[turn], isAudible: false });
      const clipMs = await start(RECORDINGS[turn]);
      if (isStopped) return quiet();
      const stepMs = clipMs ?? SILENT_MS;
      const reach = (stage: Stage) => {
        stages[turn] = stage;
        show({ turn, stages: { ...stages }, status: clipMs === null ? SILENT : STATUS[turn], isAudible: clipMs !== null });
      };
      reach(STAGE.readings);
      let share = 0;
      for (const [stage, cue] of CUES) {
        await wait((cue - share) * stepMs);
        reach(stage);
        share = cue;
      }
      await wait((1 - share) * stepMs);
    }
    show(ENDING);
  };
  void run();

  return () => {
    isStopped = true;
    for (const timer of timers) clearTimeout(timer);
    quiet();
  };
}
