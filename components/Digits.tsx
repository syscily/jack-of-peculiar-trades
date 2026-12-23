import { useState } from "react";

/** What a value was before its latest change. Null until it changes, so nothing moves when it first appears. */
function useBefore(value: string): string | null {
  const [last, setLast] = useState<{ value: string; before: string | null }>({ value, before: null });
  if (last.value !== value) setLast({ value, before: last.value });
  return last.before;
}

type Props = { value: string; motion?: "tick" | "flip" };

/** A number on tiles. Only the digits that changed move. */
export function Digits({ value, motion = "tick" }: Props) {
  const before = useBefore(value);
  const hadNumber = before !== null && /\d/.test(before);
  return (
    <span className="digits" role="img" aria-label={value}>
      {[...value].map((character, i) => {
        const fromRight = value.length - i; // so 9 to 10 changes the ones, and adds a ten
        const isChanged = hadNumber && before.at(-fromRight) !== character;
        const isMark = character === "," || character === ":";
        // The character is in the key, so a new one is a new tile, and it moves once.
        return (
          <span key={`${fromRight}${character}`} className={isMark ? "mark" : isChanged ? `tile ${motion}` : "tile"}>
            {character}
          </span>
        );
      })}
    </span>
  );
}

/** Words that tick into place when they change. */
export function Tick({ children }: { children: string }) {
  const isChanged = useBefore(children) !== null;
  return (
    <span key={children} className={isChanged ? "ticked tick" : "ticked"}>
      {children}
    </span>
  );
}
