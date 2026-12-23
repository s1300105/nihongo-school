"use client";

import { useEffect, useState } from "react";
import { Mascot } from "@/components/mascot";

/**
 * What lies over the map until the town is drawn as it stays: a sheet of washi and the kappa humming a tune, nothing
 * else (the user's choice of 2026-12-23). The home's outline (loading.tsx) shows the same sheet, so the two are one to
 * the eye. `alone`: no kappa, while somebody else is speaking on the map.
 */
export function MapCover({ open = false, alone = false }: { open?: boolean; alone?: boolean }) {
  // Once the cover has faded the kappa is taken away, and its video with it.
  const [gone, setGone] = useState(open);
  if (gone && !open) setGone(false);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setGone(true), 600);
    return () => clearTimeout(t);
  }, [open]);
  return (
    <div
      aria-hidden
      data-cover={open ? "open" : "shut"}
      className={`absolute inset-0 flex items-center justify-center bg-[#f4ecdb] transition-[opacity,visibility] duration-500 ${open ? "pointer-events-none invisible opacity-0" : ""}`}
    >
      {alone || gone ? null : <Mascot action="fun" repeat size={224} className="flat:[zoom:0.75]" />}
    </div>
  );
}
