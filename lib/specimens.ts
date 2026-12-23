/** The two hyenas, in the order they're shown. */
export type Turn = "before" | "after";

/** How far a panel has got. Each stage keeps what the one before it showed. */
export const STAGE = { waiting: 0, readings: 1, corners: 2, finding: 3, stamped: 4 } as const;
export type Stage = (typeof STAGE)[keyof typeof STAGE];

export type Scene = {
  /** Whose turn it is. Null before the first and after the last. */
  turn: Turn | null;
  before: Stage;
  after: Stage;
  status: string;
  isAudible: boolean;
};

export const OPENING: Scene = {
  turn: null,
  before: STAGE.waiting,
  after: STAGE.waiting,
  status: "Reference audio: hyena. Plays once per specimen.",
  isAudible: false,
};

export const ENDING: Scene = {
  turn: null,
  before: STAGE.stamped,
  after: STAGE.stamped,
  status: "Laugh like the hyena. Look like the retrained one.",
  isAudible: false,
};

/** The parts of an audio element this needs. */
export type Clip = Pick<HTMLAudioElement, "play" | "pause" | "duration" | "currentTime" | "volume">;

const VOLUME = 0.6;
/** For each half, if the clip can't be played. */
const SILENT_MS = 3000;
/** A clip that hasn't started by now is treated as one that can't. */
const PATIENCE_MS = 4000;
/** When each stage comes, as a share of the clip. The readings start with it. */
const CUES = [
  [STAGE.corners, 0.3],
  [STAGE.finding, 0.45],
  [STAGE.stamped, 0.75],
] as const;

const STATUS = {
  before: "Playing reference audio: hyena.",
  after: "Same hyena, same laugh. Face level.",
  silent: "Reference audio unavailable. Shown without it.",
};

/** Plays the clip once for each hyena, and says what to show as it goes. Returns a function that stops everything. */
export function playComparison(clip: Clip, show: (scene: Scene) => void): () => void {
  let isStopped = false;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  // Once stopped, a wait never ends, so nothing after it runs.
  const wait = (ms: number) => new Promise<void>((resolve) => void timers.add(setTimeout(resolve, ms)));
  const quiet = () => {
    clip.pause();
    clip.currentTime = 0;
  };

  /** How long the clip lasts, once it's playing. Null if it won't. */
  const start = async (): Promise<number | null> => {
    try {
      quiet();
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
    for (const turn of ["before", "after"] as const) {
      const stages = (stage: Stage) => (turn === "before" ? { before: stage, after: STAGE.waiting } : { before: STAGE.stamped, after: stage });
      const isFirst = turn === "before";
      show({ turn, ...stages(STAGE.waiting), status: isFirst ? OPENING.status : STATUS.after, isAudible: false });
      const clipMs = await start();
      if (isStopped) return quiet();
      const status = isFirst && clipMs === null ? STATUS.silent : STATUS[turn];
      const halfMs = clipMs ?? SILENT_MS;
      const at = (stage: Stage) => show({ turn, ...stages(stage), status, isAudible: clipMs !== null });
      at(STAGE.readings);
      let share = 0;
      for (const [stage, cue] of CUES) {
        await wait((cue - share) * halfMs);
        at(stage);
        share = cue;
      }
      await wait((1 - share) * halfMs);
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
