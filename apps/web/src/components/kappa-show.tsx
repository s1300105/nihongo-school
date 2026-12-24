"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { CHARACTERS, SHOWS, type Show } from "@/lib/mascot";

/**
 * The loading screen's kappa, at one of its shows (docs/軽さと品質.md, 描いている途中を見せない). It has to move at once,
 * and to go on moving while the page is busy: a plain <video> in the page's first HTML (scripts/loading-clips.sh lays the
 * clips on the screen's paper), which needs no script to start.
 *
 * `after`: it comes in only once the wait has lasted so long (ms), so a short one passes without it. A page's outline and
 * the page itself each have one: to the eye they are one wait, and one kappa.
 */
export function KappaShow({ after = 0 }: { after?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [show] = useState(currentShow);
  const [late] = useState(() => (after ? Math.max(0, after - waited()) : 0));
  // (React writes no `muted` into the server's HTML, and without it no browser starts the video by itself)
  const [html] = useState(
    () =>
      `<video autoplay muted loop playsinline disablepictureinpicture tabindex="-1" preload="auto" poster="${CHARACTERS.kappa.still}" src="${showUrl(show)}" class="size-full motion-reduce:hidden" data-show="${show}"></video>` +
      `<img src="${CHARACTERS.kappa.still}" alt="" class="hidden size-full motion-reduce:block">`,
  );
  useLayoutEffect(() => {
    const at = box.current;
    if (!at) return;
    since ??= performance.now();
    clearTimeout(ending);
    // The video of the outline that has just gone goes on here (moved within one task, it does not even pause).
    if (passing) at.replaceChildren(...passing);
    passing = null;
    return () => {
      const last = at.querySelector("video")?.dataset.show as Show | undefined;
      const kept = (passing = [...at.childNodes]);
      ending = window.setTimeout(() => {
        if (passing !== kept) return;
        passing = null;
        since = null;
        turn = (SHOWS.indexOf(last ?? SHOWS[0]) + 1) % SHOWS.length; // another one next time
      }, 100);
    };
  }, []);
  return (
    <div
      ref={box}
      aria-hidden
      className="pointer-events-none aspect-[480/390] w-56 select-none flat:w-42"
      // (the edge fades out: a screen may show the video's paper a shade off the page's)
      style={{
        maskImage: "linear-gradient(to right, transparent, #000 3%, #000 97%, transparent), linear-gradient(transparent, #000 3%, #000 97%, transparent)",
        maskComposite: "intersect",
        ...(late ? { animation: `appear 0.2s ease-out ${late}ms both` } : {}),
      }}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/** Which show is on in the browser; the server, which does not know, goes by the clock. */
let turn = -1;
const byClock = () => Math.floor(Date.now() / 60_000) % SHOWS.length;
function currentShow(): Show {
  if (typeof window === "undefined") return SHOWS[byClock()];
  if (turn < 0) turn = byClock();
  return SHOWS[turn];
}
const showUrl = (show: Show) => `/animations/loading/kappa_${show}.mp4`;

let since: number | null = null; // when this wait began
let passing: ChildNode[] | null = null; // the video of the one just gone, for the next
let ending = 0;
const waited = () => (since === null || typeof window === "undefined" ? 0 : performance.now() - since);

let fetched = "";
/** Gets the next show into the browser's cache, at low priority: the next wait's kappa then moves from its first moment. */
export function prefetchShow() {
  const url = showUrl(currentShow());
  if (fetched === url || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  fetched = url;
  fetch(url, { priority: "low" })
    .then((r) => r.arrayBuffer())
    .catch(() => (fetched = ""));
}
