import { type MouseEvent, useEffect, useRef, useState } from "react";
import { prefersStill } from "@/lib/motion";
import { ENDING, OPENING, playComparison, RECORDINGS, type Scene, type Specimen, SPECIMENS, type Stage, STAGE } from "@/lib/specimens";

/** A pop-out with two ways to fail, smiling and not laughing, and one to pass. It never touches the camera or microphone. */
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
            <p>Three specimens. Two ways to fail, one way to pass.</p>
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
        <audio ref={clip} src={RECORDINGS.r1} preload="auto" />
      </div>
    </dialog>
  );
}

/** Anyone who prefers less motion gets the panels as they end up, from the start. */
export function SpecimenPanels({ scene, isStill }: { scene: Scene; isStill: boolean }) {
  const { turn, stages } = isStill ? ENDING : scene;
  return (
    <div className="specimen-panels">
      {SPECIMENS.map((name) => (
        <SpecimenPanel key={name} name={name} stage={stages[name]} turn={turn} />
      ))}
    </div>
  );
}

/** Fixed, for illustration. R-3's finding is what the Lab says when it hears speech: see explainDismissal and Rejection. */
const COPY: Record<Specimen, { tag: string; title: string; laughter: number; smile: number; finding: string; stamp: "Accepted" | "Rejected" }> = {
  r1: {
    tag: "DON’T · SPECIMEN R-1",
    title: "Laughing, smiling",
    laughter: 0.88,
    smile: 0.94,
    finding: "SMILE DETECTED AT 0.4 s",
    stamp: "Rejected",
  },
  r3: {
    tag: "DON’T · SPECIMEN R-3",
    title: "Not laughing, not smiling",
    laughter: 0.03,
    smile: 0.05,
    finding: "SPEECH DETECTED · NOT RETRIED",
    stamp: "Rejected",
  },
  r2: {
    tag: "DO · SPECIMEN R-2",
    title: "Laughing, not smiling",
    laughter: 0.88,
    smile: 0.06,
    finding: "FACE HELD · 5.0 s",
    stamp: "Accepted",
  },
};

function SpecimenPanel({ name, stage, turn }: { name: Specimen; stage: Stage; turn: Specimen | null }) {
  const { tag, title, laughter, smile, finding, stamp } = COPY[name];
  const panel = useRef<HTMLElement>(null);
  const isOn = turn === name;
  useEffect(() => {
    if (isOn) panel.current?.scrollIntoView({ block: "nearest" }); // on a phone, they don't all fit
  }, [isOn]);
  const hasReadings = stage >= STAGE.readings;
  return (
    <section className={`specimen ${name} ${turn && !isOn ? "dim" : ""}`} aria-label={title} ref={panel}>
      <p className="specimen-tag">{tag}</p>
      <h3>{title}</h3>
      <div className="specimen-art">
        <Face name={name} showsCallout={stage >= STAGE.corners} />
      </div>
      <Reading label="Laughter" level={hasReadings ? laughter : 0} />
      <Reading label="Smile" level={hasReadings ? smile : 0} hasThreshold />
      <p className="specimen-finding">{stage >= STAGE.finding && finding}</p>
      {stage >= STAGE.stamped && (
        <p className={`specimen-stamp ${stamp.toLowerCase()}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={stamp === "Accepted" ? "M4 13 L10 19 L20 6" : "M5 5 L19 19 M19 5 L5 19"} />
          </svg>
          {stamp}
        </p>
      )}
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

const FACES: Record<Specimen, string> = {
  r1: "A face laughing with a smile: eyes crinkled, cheeks raised, mouth corners pulled up",
  r3: "The same face, mid-sentence, with a small open mouth and no laughter",
  r2: "The same face laughing without a smile: mouth open, teeth showing, corners level",
};

/** The same face every time. Only its brows, eyes, cheeks and mouth change. */
function Face({ name, showsCallout }: { name: Specimen; showsCallout: boolean }) {
  return (
    <svg
      viewBox="0 0 220 170"
      role="img"
      aria-label={FACES[name]}
    >
      <ellipse cx="62" cy="92" rx="7" ry="12" fill="#DCE1E5" stroke={INK} strokeWidth="2" />
      <ellipse cx="158" cy="92" rx="7" ry="12" fill="#DCE1E5" stroke={INK} strokeWidth="2" />
      <ellipse cx="110" cy="90" rx="48" ry="58" fill="#DCE1E5" stroke={INK} strokeWidth="2.5" />
      <path
        d="M63 90 Q60 150 110 162 Q160 150 157 90 Q152 106 142 108 Q128 102 110 103 Q92 102 78 108 Q68 106 63 90 Z"
        fill="#4A535C"
        stroke={INK}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M86 108 Q110 96 134 108 Q110 104 86 108 Z" fill="#4A535C" stroke={INK} strokeWidth="1.5" />
      <path d="M110 86 Q106 100 103 104 Q110 108 117 104" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <path d="M64 50 Q64 8 110 8 Q156 8 156 50 Z" fill="#17212A" stroke={INK} strokeWidth="2" />
      <path d="M110 9 V50" stroke="#2E3B47" strokeWidth="1.5" />
      <path
        d="M54 51 Q110 41 166 51 Q168 58 156 58 Q110 50 64 58 Q52 58 54 51 Z"
        fill="#2D5B8A"
        stroke={INK}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="110" cy="9" r="3" fill="#2D5B8A" />
      {name === "r1" && (
        <>
          <path d="M84 64 Q94 57 104 63 M116 63 Q126 57 136 64" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <path d="M86 79 Q94 71 102 79 M118 79 Q126 71 134 79" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <path d="M78 98 Q84 103 90 100 M142 98 Q136 103 130 100" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
          <path
            d="M82 110 Q110 124 138 110 Q133 142 110 144 Q87 142 82 110 Z"
            fill="#3A2A26"
            stroke={INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M86 113 Q110 125 134 113 L132 119 Q110 130 88 119 Z" fill="#fff" />
          <ellipse cx="110" cy="137" rx="12" ry="4" fill="#C8665A" />
        </>
      )}
      {name === "r3" && (
        <>
          <path d="M85 65 H104 M116 65 H135" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <circle cx="95" cy="78" r="3.5" fill={INK} />
          <circle cx="125" cy="78" r="3.5" fill={INK} />
          <ellipse cx="110" cy="124" rx="12" ry="11" fill="#3A2A26" stroke={INK} strokeWidth="2.5" />
          <path d="M101 118 Q110 111 119 118 Q110 121 101 118 Z" fill="#fff" />
          <ellipse cx="110" cy="130" rx="6" ry="2.5" fill="#C8665A" />
        </>
      )}
      {name === "r2" && (
        <>
          <path d="M85 62 L104 68 M116 68 L135 62" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M108 63 v6 M112 63 v6" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="95" cy="78" r="3.5" fill={INK} />
          <circle cx="125" cy="78" r="3.5" fill={INK} />
          <path
            d="M86 114 H134 V128 Q134 131 131 131 H89 Q86 131 86 128 Z"
            fill="#3A2A26"
            stroke={INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M88 115 H132 V121 H88 Z" fill="#fff" />
          <path d="M88 125 H132 V128 Q132 129 131 129 H89 Q88 129 88 128 Z" fill="#fff" />
          <path d="M86 114 H134" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}
      <g className={showsCallout ? "specimen-callout shown" : "specimen-callout"}>
        {name === "r1" && (
          <>
            <circle cx="82" cy="110" r="4" />
            <circle cx="138" cy="110" r="4" />
            <line x1="142" y1="112" x2="174" y2="140" />
            <text x="216" y="154" textAnchor="end">
              CORNERS: RAISED
            </text>
          </>
        )}
        {name === "r3" && (
          <>
            <line x1="124" y1="126" x2="174" y2="134" />
            <text x="216" y="146" textAnchor="end">
              SPEECH,
              <tspan x="216" dy="11">
                {" "}
                NOT LAUGHTER
              </tspan>
            </text>
          </>
        )}
        {name === "r2" && (
          <>
            <circle cx="86" cy="114" r="4" />
            <circle cx="134" cy="114" r="4" />
            <line x1="138" y1="116" x2="174" y2="142" />
            <text x="216" y="156" textAnchor="end">
              CORNERS: LEVEL
            </text>
          </>
        )}
      </g>
    </svg>
  );
}
