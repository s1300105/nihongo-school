"use client";

import { useEffect, useState } from "react";
import { KappaShow, prefetchShow } from "@/components/kappa-show";
import { leftLately } from "./hold";

/** Back on a map left a moment ago, how long the wait lasts before the kappa comes in (ms). */
const SHORT = 1000;

/**
 * What lies over the map until the town is drawn as it stays: a sheet of washi and the kappa at one of its shows,
 * nothing else (the user's choice of 2026-12-23). The home's outline (loading.tsx) shows the same sheet, so the two are one to
 * the eye. Back on a map left a moment ago (`region`: this one; the outline does not know which it will be), most of it is
 * still there and the wait is short: the sheet alone, unless it lasts. `alone`: no kappa, while somebody else is speaking
 * on the map.
 */
export function MapCover({ region, open = false, alone = false }: { region?: string; open?: boolean; alone?: boolean }) {
  // Once the cover has faded the kappa is taken away, and its video with it.
  const [gone, setGone] = useState(open);
  const [short] = useState(() => leftLately(region));
  if (gone && !open) setGone(false);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setGone(true), 600);
    const next = setTimeout(prefetchShow, 2000); // (for the lesson opened from here)
    return () => {
      clearTimeout(t);
      clearTimeout(next);
    };
  }, [open]);
  return (
    <div
      aria-hidden
      data-cover={open ? "open" : "shut"}
      className={`absolute inset-0 flex items-center justify-center bg-[#f4ecdb] transition-[opacity,visibility] ${short ? "duration-200" : "duration-500"} ${open ? "pointer-events-none invisible opacity-0" : ""}`}
    >
      {alone || gone ? null : <KappaShow after={short ? SHORT : 0} />}
    </div>
  );
}
