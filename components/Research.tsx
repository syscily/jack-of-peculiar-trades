import { useEffect, useState } from "react";
import type { Strategy } from "@/lib/assignment";
import { fetchResearch } from "@/lib/guild-api";
import type { Research as Findings } from "@/lib/types";

const STRATEGIES: { id: Strategy; name: string }[] = [
  { id: "opposite", name: "Do the opposite" },
  { id: "more", name: "More of the same" },
];

/** Which coaching strategy works better, over every take 2 so far. Fetches again when take 2 is graded. */
export function Research({ graded }: { graded: boolean }) {
  const [findings, setFindings] = useState<Findings | null>(null);
  useEffect(() => void fetchResearch().then((next) => next && setFindings(next)), [graded]);

  return (
    <section className="panel" aria-labelledby="research-heading">
      <h2 id="research-heading">Ongoing research</h2>
      <p>After take 1, the guild coaches each apprentice in one of two ways, at random. Which one helps more?</p>
      <ul className="steps">
        {STRATEGIES.map(({ id, name }) => {
          const { attempts, average } = findings?.[id] ?? { attempts: 0, average: 0 };
          return (
            <li key={id}>
              <span>{name}</span>
              <span>
                {attempts === 0
                  ? "No attempts yet"
                  : `${Math.round(average * 100)} / 100 over ${attempts} ${attempts === 1 ? "attempt" : "attempts"}`}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
