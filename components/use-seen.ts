import { type RefObject, useEffect, useState } from "react";

/** True once most of an element has been on the screen, so what happens there isn't missed. */
export function useSeen(element: RefObject<Element | null>): boolean {
  const [isSeen, setIsSeen] = useState(false);
  useEffect(() => {
    if (!element.current) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setIsSeen(true), { threshold: 0.6 });
    observer.observe(element.current);
    return () => observer.disconnect();
  }, [element]);
  return isSeen;
}
