import { useEffect, useState } from "react";
import { BOOT_LINES, INSTRUMENTS, type Instrument, litLamps } from "@/lib/boot";
import { prefersStill } from "@/lib/motion";

/** Between lamps, if several instruments are ready at once. All six take under a second. */
const LAMP_MS = 150;

/** One lamp for each instrument, lit once it's really ready. */
export function BootPanel({ done }: { done: Instrument[] }) {
  const [lit, setLit] = useState<Instrument[]>([]);
  const next = litLamps(done).find((name) => !lit.includes(name));

  useEffect(() => {
    if (!next) return;
    const timer = setTimeout(() => setLit((lamps) => [...lamps, next]), prefersStill() ? 0 : LAMP_MS);
    return () => clearTimeout(timer);
  }, [next]);

  const latest = INSTRUMENTS.findLast((name) => lit.includes(name));
  return (
    <div className="boot">
      <div className="lamps" aria-hidden="true">
        {INSTRUMENTS.map((name) => (
          <i key={name} className={lit.includes(name) ? "lamp lit" : "lamp"} />
        ))}
      </div>
      <p aria-live="polite">{latest ? BOOT_LINES[latest] : "STANDING BY"}</p>
    </div>
  );
}
