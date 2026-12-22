"use client";

import { useEffect, useRef, useState } from "react";

const STEP = 60;

/**
 * The rows of a long list, a part at a time: the next part comes in a screen or two before the end is reached (or with
 * the button, from the keyboard). A student who has finished N4 has 1,300 words, which a phone would take seconds to lay out.
 */
export function useMore<T>(rows: readonly T[]) {
  const [shown, setShown] = useState(STEP);
  const end = useRef<HTMLButtonElement>(null);
  const left = rows.length - shown;
  useEffect(() => {
    const el = end.current;
    if (!el) return;
    const seen = new IntersectionObserver((all) => all.some((e) => e.isIntersecting) && setShown((n) => n + STEP), { rootMargin: "1200px" });
    seen.observe(el);
    return () => seen.disconnect();
  }, [shown, left > 0]);
  const more =
    left > 0 ? (
      <button ref={end} type="button" onClick={() => setShown((n) => n + STEP)} className="w-full rounded-2xl py-3 text-sm font-extrabold text-stone-500 hover:bg-stone-100">
        Show more ({left} left)
      </button>
    ) : null;
  return { rows: rows.slice(0, shown), more, restart: () => setShown(STEP) };
}
