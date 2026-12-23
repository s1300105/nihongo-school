"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { preload } from "react-dom";
import dynamic from "next/dynamic";
import {
  calmer,
  CHARACTERS,
  type CharacterId,
  clipMove,
  clipsBetween,
  clipUrl,
  isClipped,
  isStandIn,
  type GuestId,
  type KappaAction,
  type KappaClip,
  type ClippedId,
  KAPPA_HEIGHT,
  KAPPA_RIV,
  KAPPA_WIDTH,
  LOOPING_CLIPS,
  type YokaiAction,
  type YokaiId,
} from "@/lib/mascot";
import { pickWidth, playStacked, stackedSupported } from "@/lib/stacked-alpha";

// Rive's engine, served from this site rather than a public CDN. The path is the same on the server and in
// the browser, so the server can ask the browser to start fetching it with the page.
export const RIVE_WASM = new URL("@rive-app/canvas-lite/rive.wasm", import.meta.url).pathname;

// Rive draws only characters that have no clips (none of the regular five), so its runtime (about 70 KB of
// script, gzipped) is a separate chunk, fetched only when such a character is on the page.
const Character = dynamic(() => import("./mascot-rive"), { ssr: false });

export const motionQuery = () => window.matchMedia("(prefers-reduced-motion: reduce)");
export const subscribeMotion = (cb: () => void) => {
  const q = motionQuery();
  q.addEventListener("change", cb);
  return () => q.removeEventListener("change", cb);
};
const noSubscribe = () => () => {};

/** Which character, with the moves it has: the kappa can also walk, the yokai cannot. */
type Who =
  | { character?: "kappa" | "kappa-side"; action?: KappaAction; then?: KappaAction }
  | { character: YokaiId | GuestId; action?: YokaiAction; then?: YokaiAction };
export type MascotProps = Who & { once?: boolean; repeat?: boolean; size?: number; zoom?: number; className?: string };

/**
 * A character, animated: the kappa unless `character` says otherwise. `action` picks the move; with `once`, it
 * plays one loop and then does `then`; with `repeat`, it goes on and on, also a move that otherwise ends (where no clip
 * can play, the still rocks instead). Purely decorative, so hidden from screen readers. `size` is the width;
 * the height follows the artboard, so characters of the same size stand on the same ground. `zoom` is how much
 * larger a parent may scale it up (the yokai on the map, close up in a talk), so the clip it plays stays sharp there.
 */
export function Mascot({ character = "kappa", action = "idle", once = false, repeat = false, then = "idle", size = 96, zoom = 1, className = "" }: MascotProps) {
  const clipped = isClipped(character);
  // A guest whose clips have not come yet: only its still picture, nothing to animate.
  const standIn = isStandIn(character);
  // A character drawn from kappa.riv (none of the regular five): start fetching the engine and the file with the page.
  if (!clipped && !standIn) {
    preload(RIVE_WASM, { as: "fetch", crossOrigin: "anonymous" });
    preload(KAPPA_RIV, { as: "fetch", crossOrigin: "anonymous" });
  }
  // The animation plays in the browser only. Until it has drawn, the character stands still in a picture.
  const client = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [ready, setReady] = useState<CharacterId | null>(null);
  // The clips cannot play here (no WebGL, WebGL drawn on the CPU, or the browser will not play video):
  // it stays a still, and none of its clips are fetched.
  const [failed, setFailed] = useState(false);
  const playable = useSyncExternalStore(noSubscribe, stackedSupported, () => false);
  const still = standIn || (clipped && (failed || !playable));
  const shown = ready === character && !still;
  return (
    <div
      aria-hidden
      className={`pointer-events-none relative shrink-0 select-none ${className}`}
      style={{ width: size, aspectRatio: `${KAPPA_WIDTH} / ${KAPPA_HEIGHT}` }}
    >
      {shown ? null : (
        // eslint-disable-next-line @next/next/no-img-element -- a small still, shown only while the animation loads
        <img src={CHARACTERS[character].still} alt="" draggable={false} className={`absolute inset-0 size-full origin-bottom object-contain object-bottom ${repeat && client && still ? "motion-safe:animate-waddle" : ""}`} />
      )}
      {client && !still ? (
        <div className={`absolute inset-0 ${shown ? "" : "opacity-0"}`}>
          {/* Rive keeps the artboard it loaded first, so another character is a new one. */}
          {clipped ? (
            <Kappa
              key={character}
              id={character}
              action={action}
              once={once}
              repeat={repeat}
              then={then}
              drawnAt={size * zoom}
              onReady={() => setReady(character)}
              onFailed={() => setFailed(true)}
            />
          ) : (
            <Character key={character} character={character} action={action} once={once} then={then} onReady={() => setReady(character)} />
          )}
        </div>
      ) : null}
    </div>
  );
}

// Clips a character will play next, fetched ahead into the browser's cache (once each per page).
const fetched = new Set<string>();
const fetchAhead = (url: string) => {
  if (fetched.has(url)) return;
  fetched.add(url);
  fetch(url, { priority: "low" })
    .then((r) => r.arrayBuffer())
    .catch(() => fetched.delete(url));
};

/**
 * Fetch a character's clips ahead, at low priority, into the browser's cache: the moves a scene is about to ask for
 * (a yokai about to step out on the map), at the width they are `drawn` at (size × zoom). Nothing when clips cannot play here.
 */
export function prefetchMascot(id: CharacterId, moves: readonly KappaAction[], drawn: number) {
  if (!isClipped(id) || !stackedSupported()) return;
  const width = pickWidth(drawn);
  for (const m of moves) fetchAhead(clipUrl(id, clipMove(id, m), width));
  fetchAhead(CHARACTERS[id].still);
}

type Play = { n: number; clips: KappaClip[]; step: number };

/**
 * A 3D character (the kappa or a yokai), from its clips. A move is a list of clips (walking starts and stops with its joins); each plays
 * to its end and the next follows, and the last repeats or holds its last frame, standing. The clip that was on
 * stays under a new one until the new one has drawn, so nothing flickers in between.
 */
function Kappa({
  id,
  action,
  once,
  repeat,
  then,
  drawnAt,
  onReady,
  onFailed,
}: {
  id: ClippedId;
  action: KappaAction;
  once: boolean;
  repeat: boolean;
  then: KappaAction;
  /** The largest CSS width it is drawn at. */
  drawnAt: number;
  onReady: () => void;
  onFailed: () => void;
}) {
  const reduced = useSyncExternalStore(subscribeMotion, () => motionQuery().matches, () => false);
  // Only drawn in the browser, so the screen's pixel ratio is known: the smallest clip that is sharp at this size.
  const width = pickWidth(drawnAt);
  // `finished` is the move whose one play has ended; a new move starts it over.
  const [finished, setFinished] = useState<KappaAction | null>(null);
  const [current, setCurrent] = useState(action);
  if (current !== action) {
    setCurrent(action);
    setFinished(null);
  }
  const want = once && finished === action ? then : action;
  const move = clipMove(id, reduced ? calmer(want) : want);

  // What is playing: each new move is a new play, its clips one after another.
  const [shown, setShown] = useState(move);
  const [play, setPlay] = useState<Play>(() => ({ n: 0, clips: clipsBetween(null, move), step: 0 }));
  if (shown !== move) {
    setShown(move);
    setPlay((p) => ({ n: p.n + 1, clips: clipsBetween(shown, move), step: 0 }));
  }
  const clip = play.clips[play.step];
  const last = play.step === play.clips.length - 1;
  const key = `${play.n}.${play.step}`;

  // Only what comes next is fetched ahead: the rest of this move, the move after a one-off, the stop of a walk.
  useEffect(() => {
    const next: KappaClip[] = play.clips.slice(play.step + 1);
    if (once) next.push(clipMove(id, then));
    if (move === "walk") next.push("walk_out");
    for (const c of next) fetchAhead(clipUrl(id, c, width));
  }, [play, id, width, once, then, move]);

  // A clip has ended: the next clip of the move, or, for a one-off, the move after it.
  const ended = (k: string) => {
    if (k !== key) return;
    if (!last) setPlay((p) => (`${p.n}.${p.step}` === k ? { ...p, step: p.step + 1 } : p));
    else if (once) setFinished(action);
  };

  // The clips on screen: the one playing, and under it the one before until the new one has drawn.
  const [layers, setLayers] = useState<{ key: string; clip: KappaClip; loop: boolean }[]>([]);
  const loop = last && (LOOPING_CLIPS.has(clip) || (repeat && !reduced)) && !(once && move === action);
  if (layers.at(-1)?.key !== key) setLayers((l) => [...l.slice(-1), { key, clip, loop }]);
  const drawn = (k: string) => {
    setLayers((l) => (l.at(-1)?.key === k ? l.slice(-1) : l));
    onReady();
  };

  return (
    <div className="absolute inset-0">
      {layers.map((l) => (
        <Clip
          key={l.key}
          url={clipUrl(id, l.clip, width)}
          clip={l.clip}
          loop={l.loop}
          onDrawn={() => drawn(l.key)}
          onEnded={() => ended(l.key)}
          onFailed={onFailed}
        />
      ))}
    </div>
  );
}

/**
 * One clip, drawn by lib/stacked-alpha.ts on a clear canvas from its H.264 video (hardware-decoded everywhere,
 * Safari too). Without WebGL, or when the browser will not play (iOS in Low Power Mode), the character stays a still.
 */
function Clip({
  url,
  clip,
  loop,
  onDrawn,
  onEnded,
  onFailed,
}: {
  url: string;
  clip: KappaClip;
  loop: boolean;
  onDrawn: () => void;
  onEnded: () => void;
  onFailed: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const events = useRef({ onDrawn, onEnded, onFailed });
  useEffect(() => {
    events.current = { onDrawn, onEnded, onFailed };
  });
  useEffect(() => {
    const played = playStacked(box.current!, url, {
      loop,
      onFirstFrame: () => events.current.onDrawn(),
      onEnded: () => events.current.onEnded(),
      onBlocked: () => events.current.onFailed(),
    });
    if (!played) {
      events.current.onFailed();
      return;
    }
    return () => played.stop();
  }, [url, loop]);
  return <div ref={box} data-clip={clip} className="absolute inset-0" />;
}

/** A character (the kappa unless said otherwise) saying something, in a speech bubble beside it. */
export function MascotSays({
  size = 80,
  children,
  className = "",
  ...who
}: Who & { once?: boolean; size?: number; children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex items-end gap-3 ${className}`}>
      <Mascot {...who} size={size} className="flat:[zoom:0.75]" />
      <div className="relative mb-3 min-w-0 rounded-3xl bg-white px-5 py-4 flat:mb-1 flat:py-2.5 text-[15px] font-semibold text-stone-800 shadow-[0_1px_2px_rgba(28,25,23,0.05),0_12px_32px_-14px_rgba(28,25,23,0.22)] ring-1 ring-stone-900/[0.06]">
        <span aria-hidden className="absolute -left-[7px] bottom-5 size-3.5 rotate-45 bg-white ring-1 ring-stone-900/[0.06] [clip-path:polygon(0_0,0_100%,100%_100%)]" />
        {children}
      </div>
    </div>
  );
}
