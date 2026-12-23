import { type MouseEvent, useEffect, useRef, useState } from "react";
import { prefersStill } from "@/lib/motion";
import { ENDING, OPENING, playComparison, type Scene, type Stage, STAGE, type Turn } from "@/lib/specimens";

const CLIP = "/reference-specimen-r1.mp3";

/** A pop-out with the same laugh twice: the hyena fails, then passes after training. It never touches the camera or microphone. */
export function Specimens({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const clip = useRef<HTMLAudioElement>(null);
  const stop = useRef(() => {});
  const [scene, setScene] = useState(OPENING);
  const isStill = prefersStill();

  // However it goes away, the sound and the timers go with it.
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    return () => stop.current();
  }, []);

  function play() {
    if (!clip.current) return;
    stop.current();
    stop.current = playComparison(clip.current, setScene);
  }

  // The browser's own "close" event can wait for the next frame, and the sound shouldn't.
  function close() {
    stop.current();
    dialog.current?.close();
  }

  const closeFromBackdrop = ({ target, currentTarget }: MouseEvent<HTMLDialogElement>) => {
    if (target === currentTarget) close();
  };

  return (
    <dialog
      className="specimens"
      aria-labelledby="specimens-heading"
      ref={dialog}
      onCancel={() => stop.current()} // Esc
      onClose={onClose}
      onClick={closeFromBackdrop}
    >
      <div className="specimens-body">
        <div className="specimens-head">
          <div>
            <h2 id="specimens-heading">Reference specimens</h2>
            <p>Same hyena, same laugh. One of them passes.</p>
          </div>
          <button type="button" aria-label="Close" onClick={close}>
            ✕
          </button>
        </div>
        <SpecimenPanels scene={scene} isStill={isStill} />
        <div className="specimens-foot">
          <div>
            <p role="status">
              <span className={scene.isAudible && !isStill ? "wave playing" : "wave"} aria-hidden="true">
                {Array.from({ length: 10 }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
              {scene.status}
            </p>
            <p className="specimens-caveat">Illustration. Not a measurement.</p>
          </div>
          <button className="button" type="button" onClick={play}>
            ▶ Play comparison
          </button>
        </div>
        <audio ref={clip} src={CLIP} preload="auto" />
      </div>
    </dialog>
  );
}

/** Anyone who prefers less motion gets both panels as they end up, from the start. */
export function SpecimenPanels({ scene, isStill }: { scene: Scene; isStill: boolean }) {
  const { turn, before, after } = isStill ? ENDING : scene;
  return (
    <div className="specimen-pair">
      <Specimen name="before" stage={before} turn={turn} />
      <Specimen name="after" stage={after} turn={turn} />
    </div>
  );
}

const COPY = {
  before: { tag: "DON’T · SPECIMEN R-1", title: "Hyena, before training", smile: 0.94, finding: "SMILE DETECTED AT 0.4 s", stamp: "Rejected" },
  after: { tag: "DO · SPECIMEN R-1, RETRAINED", title: "Hyena, after training", smile: 0.06, finding: "FACE HELD · 5.0 s", stamp: "Accepted" },
};
const LAUGHTER = 0.88;

function Specimen({ name, stage, turn }: { name: Turn; stage: Stage; turn: Turn | null }) {
  const { tag, title, smile, finding, stamp } = COPY[name];
  const panel = useRef<HTMLElement>(null);
  const isOn = turn === name;
  useEffect(() => {
    if (isOn) panel.current?.scrollIntoView({ block: "nearest" }); // on a small phone, only one may fit
  }, [isOn]);
  return (
    <section className={`specimen ${name} ${turn && !isOn ? "dim" : ""}`} aria-label={title} ref={panel}>
      <p className="specimen-tag">{tag}</p>
      <h3>{title}</h3>
      <div className="specimen-art">
        <Hyena isTrained={name === "after"} showsCorners={stage >= STAGE.corners} />
      </div>
      <Reading label="Laughter" level={stage >= STAGE.readings ? LAUGHTER : 0} />
      <Reading label="Smile" level={stage >= STAGE.readings ? smile : 0} hasThreshold />
      <p className="specimen-finding">{stage >= STAGE.finding && finding}</p>
      {stage >= STAGE.stamped && <p className="specimen-stamp">{stamp}</p>}
    </section>
  );
}

function Reading({ label, level, hasThreshold }: { label: string; level: number; hasThreshold?: boolean }) {
  return (
    <p className={`specimen-reading ${label.toLowerCase()}`}>
      <span>{label}</span>
      <span className="specimen-bar" aria-hidden="true">
        <i style={{ width: `${level * 100}%` }} />
        {hasThreshold && <b />}
      </span>
      <span className="readout">{level.toFixed(2)}</span>
    </p>
  );
}

const INK = "#111417";

/** The same hyena both times. Only its brows, eyes and mouth change. */
function Hyena({ isTrained, showsCorners }: { isTrained: boolean; showsCorners: boolean }) {
  return (
    <svg
      viewBox="0 0 220 170"
      role="img"
      aria-label={isTrained ? "The same hyena, laughing with a level mouth" : "A grinning hyena with its mouth corners raised"}
    >
      <g stroke={INK} strokeWidth="2.5">
        <ellipse cx="62" cy="40" rx="14" ry="20" transform="rotate(-25 62 40)" fill="#CBB99A" />
        <ellipse cx="138" cy="40" rx="14" ry="20" transform="rotate(25 138 40)" fill="#CBB99A" />
        <ellipse cx="100" cy="82" rx="52" ry="46" fill="#D8C7A6" />
      </g>
      <g fill="#7A6A52">
        <circle cx="70" cy="66" r="4" />
        <circle cx="132" cy="62" r="3.5" />
        <circle cx="62" cy="92" r="3" />
        <circle cx="140" cy="90" r="4" />
        <circle cx="84" cy="52" r="3" />
        <circle cx="118" cy="50" r="3" />
      </g>
      <ellipse cx="100" cy="112" rx="32" ry="22" fill="#E8DCC4" stroke={INK} strokeWidth="2.5" />
      <ellipse cx="100" cy="98" rx="10" ry="6" fill={INK} />
      {isTrained ? (
        <>
          <path d="M78 68 h16 M106 68 h16 M80 116 H120" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <circle cx="86" cy="76" r="3.5" fill={INK} />
          <circle cx="114" cy="76" r="3.5" fill={INK} />
        </>
      ) : (
        <>
          <path d="M80 74 q6 -6 12 0 M108 74 q6 -6 12 0" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <path d="M72 110 Q100 140 128 110 Q100 124 72 110 Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M84 115 v6 M92 118 v7 M100 119 v7 M108 118 v7 M116 115 v6" stroke={INK} strokeWidth="1.5" />
        </>
      )}
      <g className={showsCorners ? "corners shown" : "corners"}>
        <circle cx={isTrained ? 80 : 72} cy={isTrained ? 116 : 110} r="4" />
        <circle cx={isTrained ? 120 : 128} cy={isTrained ? 116 : 110} r="4" />
        <line x1={isTrained ? 124 : 132} y1={isTrained ? 118 : 112} x2="172" y2={isTrained ? 142 : 140} />
        <text x="216" y={isTrained ? 156 : 154} textAnchor="end">
          {isTrained ? "CORNERS: LEVEL" : "CORNERS: RAISED"}
        </text>
      </g>
    </svg>
  );
}
