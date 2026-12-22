"use client";

import { useEffect, useRef, useState } from "react";

const STEP = 60;

/**
 * The rows of a long list, a part at a time: the next part comes in a screen or two before the end is reached (or with
 * the button, from the keyboard). A student who has finished N4 has 1,300 words, which a phone would take seconds to lay out.
 * `rest`: how many more there are on the server, and how to get them all, once the end of `rows` is near.
 */
export function useMore<T>(first: readonly T[], rest?: { count: number; load: () => Promise<T[]> }) {
  const [shown, setShown] = useState(STEP);
  const [loaded, setLoaded] = useState<readonly T[] | null>(null);
  const [state, setState] = useState<"" | "asking" | "failed">("");
  const rows = rest && loaded ? [...first, ...loaded] : first;
  const left = rows.length + (rest && !loaded ? rest.count : 0) - shown;
  const next = async () => {
    if (rows.length > shown || !rest || loaded) return setShown((n) => n + STEP);
    if (state === "asking") return;
    setState("asking");
    try {
      setLoaded(await rest.load());
      setShown((n) => n + STEP);
      setState("");
    } catch {
      setState("failed"); // (asked again only with the button)
    }
  };
  const near = useRef(() => {});
  useEffect(() => {
    near.current = () => void (state === "failed" || next());
  });
  const end = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = end.current;
    if (!el) return;
    const seen = new IntersectionObserver((all) => all.some((e) => e.isIntersecting) && near.current(), { rootMargin: "1200px" });
    seen.observe(el);
    return () => seen.disconnect();
  }, [shown, left > 0]);
  const more =
    left > 0 ? (
      <button ref={end} type="button" onClick={next} className="w-full rounded-2xl py-3 text-sm font-extrabold text-stone-500 hover:bg-stone-100">
        {state === "asking" ? "Loading…" : state === "failed" ? "Could not load the rest. Try again" : `Show more (${left} left)`}
      </button>
    ) : null;
  return { rows: rows.slice(0, shown), more, restart: () => setShown(STEP) };
}
