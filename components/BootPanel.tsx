import { useEffect, useState } from "react";
import { BOOT_LINES, EARS_UNAVAILABLE, type Ears, INSTRUMENTS, type Instrument, litLamps } from "@/lib/boot";
import { prefersStill } from "@/lib/motion";

/** Between lamps, if several instruments are ready at once. All six take under a second. */
const LAMP_MS = 150;

/** One lamp for each instrument, lit once it's really ready. */
export function BootPanel({ instruments, ears }: { instruments: Instrument[]; ears: Ears }) {
  const done: Instrument[] = ears === "loading" ? instruments : [...instruments, "ear model"]; // or known not to be
  const [lit, setLit] = useState<Instrument[]>([]);
  const next = litLamps(done).find((name) => !lit.includes(name));

  useEffect(() => {
    if (!next) return;
    const timer = setTimeout(() => setLit((lamps) => [...lamps, next]), prefersStill() ? 0 : LAMP_MS);
    return () => clearTimeout(timer);
  }, [next]);

  return <Lamps lit={lit} ears={ears} />;
}

export function Lamps({ lit, ears }: { lit: Instrument[]; ears: Ears }) {
  const isDeaf = ears === "unavailable" && lit.includes("ear model");
  const latest = INSTRUMENTS.findLast((name) => lit.includes(name));
  return (
    <div className="boot">
      <div className="lamps" aria-hidden="true">
        {INSTRUMENTS.map((name) => (
          <i key={name} className={!lit.includes(name) ? "lamp" : isDeaf && name === "ear model" ? "lamp unavailable" : "lamp lit"} />
        ))}
      </div>
      <div aria-live="polite">
        <p>{latest ? (isDeaf && latest === "ear model" ? EARS_UNAVAILABLE : BOOT_LINES[latest]) : "STANDING BY"}</p>
        {isDeaf && latest !== "ear model" && <p>{EARS_UNAVAILABLE}</p>}
      </div>
    </div>
  );
}
