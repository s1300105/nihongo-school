"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { preload } from "react-dom";
import { Alignment, Fit, Layout, RuntimeLoader, useRive, useViewModelInstanceEnum } from "@rive-app/react-webgl2";
import {
  calmer,
  CHARACTERS,
  type CharacterId,
  CLIP_MS,
  clipMove,
  clipsBetween,
  clipUrl,
  isClipped,
  type KappaAction,
  type KappaClip,
  type KappaId,
  KAPPA_HEIGHT,
  KAPPA_LOOP_MS,
  KAPPA_PROPERTY,
  KAPPA_RIV,
  KAPPA_WIDTH,
  LOOPING_CLIPS,
  type YokaiAction,
  type YokaiId,
} from "@/lib/mascot";

// Rive's engine, served from this site rather than a public CDN. The path is the same on the server and in
// the browser, so the server can ask the browser to start fetching it with the page.
const RIVE_WASM = new URL("@rive-app/webgl2/rive.wasm", import.meta.url).pathname;
RuntimeLoader.setWasmUrl(RIVE_WASM);

const LAYOUT = new Layout({ fit: Fit.Contain, alignment: Alignment.BottomCenter });

const motionQuery = () => window.matchMedia("(prefers-reduced-motion: reduce)");
const subscribeMotion = (cb: () => void) => {
  const q = motionQuery();
  q.addEventListener("change", cb);
  return () => q.removeEventListener("change", cb);
};
const noSubscribe = () => () => {};

/** Which character, with the moves it has: the kappa can also walk, the yokai cannot. */
type Who =
  | { character?: "kappa" | "kappa-side"; action?: KappaAction; then?: KappaAction }
  | { character: YokaiId; action?: YokaiAction; then?: YokaiAction };
type MascotProps = Who & { once?: boolean; size?: number; className?: string };

/**
 * A character, animated: the kappa unless `character` says otherwise. `action` picks the move; with `once`, it
 * plays one loop and then does `then`. Purely decorative, so hidden from screen readers. `size` is the width;
 * the height follows the artboard, so characters of the same size stand on the same ground.
 */
export function Mascot({ character = "kappa", action = "idle", once = false, then = "idle", size = 96, className = "" }: MascotProps) {
  const clipped = isClipped(character);
  // A yokai: start fetching the engine and the animation (one file for every yokai) with the page.
  if (!clipped) {
    preload(RIVE_WASM, { as: "fetch", crossOrigin: "anonymous" });
    preload(KAPPA_RIV, { as: "fetch", crossOrigin: "anonymous" });
  }
  // The animation plays in the browser only. Until it has drawn, the character stands still in a picture.
  const client = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [ready, setReady] = useState<CharacterId | null>(null);
  const shown = ready === character;
  return (
    <div
      aria-hidden
      className={`pointer-events-none relative shrink-0 select-none ${className}`}
      style={{ width: size, aspectRatio: `${KAPPA_WIDTH} / ${KAPPA_HEIGHT}` }}
    >
      {shown ? null : (
        // eslint-disable-next-line @next/next/no-img-element -- a small still, shown only while the animation loads
        <img src={CHARACTERS[character].still} alt="" draggable={false} className="absolute inset-0 size-full object-contain object-bottom" />
      )}
      {client ? (
        <div className={`absolute inset-0 ${shown ? "" : "opacity-0"}`}>
          {/* Rive keeps the artboard it loaded first, so another character is a new one. */}
          {clipped ? (
            <Kappa key={character} id={character} action={action} once={once} then={then} onReady={() => setReady(character)} />
          ) : (
            <Character key={character} character={character} action={action} once={once} then={then} onReady={() => setReady(character)} />
          )}
        </div>
      ) : null}
    </div>
  );
}

function Character({
  character,
  action,
  once,
  then,
  onReady,
}: {
  character: CharacterId;
  action: KappaAction;
  once: boolean;
  then: KappaAction;
  onReady: () => void;
}) {
  const reduced = useSyncExternalStore(subscribeMotion, () => motionQuery().matches, () => false);
  // `finished` is the move whose one loop has played; a new move starts it over.
  const [finished, setFinished] = useState<KappaAction | null>(null);
  const [current, setCurrent] = useState(action);
  if (current !== action) {
    setCurrent(action);
    setFinished(null);
  }
  const { rive, RiveComponent } = useRive({
    src: KAPPA_RIV,
    artboard: CHARACTERS[character].artboard,
    stateMachine: CHARACTERS[character].machine,
    layout: LAYOUT,
    autoplay: true,
    autoBind: true,
    // Swap the still for the animation once its first frames are on the canvas.
    onLoad: () => requestAnimationFrame(() => requestAnimationFrame(onReady)),
  });
  const { setValue } = useViewModelInstanceEnum(KAPPA_PROPERTY, rive?.viewModelInstance);

  // A one-off move goes back to `then` after one loop.
  useEffect(() => {
    const ms = KAPPA_LOOP_MS[action];
    if (!once || !ms) return;
    const t = setTimeout(() => setFinished(action), ms);
    return () => clearTimeout(t);
  }, [action, once]);
  const move = once && finished === action ? then : action;

  useEffect(() => {
    setValue(reduced ? calmer(move) : move);
  }, [move, reduced, setValue]);

  return <RiveComponent />;
}

// Safari cannot show a VP9 clip's clear background, so it gets the same frames as an animated WebP.
const webmAlpha = () =>
  document.createElement("video").canPlayType('video/webm; codecs="vp9"') !== "" &&
  !/^((?!chrome|android).)*safari/i.test(navigator.userAgent);

// Each clip is fetched once; every play gets its own object URL, so a WebP plays from its first frame again
// (a browser shares an animated image between the pictures with the same address).
const clipFiles = new Map<string, Promise<Blob>>();
const clipFile = (url: string) => {
  let file = clipFiles.get(url);
  if (!file) {
    file = fetch(url).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`${url}: ${r.status}`))));
    file.catch(() => clipFiles.delete(url));
    clipFiles.set(url, file);
  }
  return file;
};

type Play = { n: number; clips: KappaClip[]; step: number };

/**
 * The 3D kappa, from its clips. A move is a list of clips (walking starts and stops with its joins); each plays
 * to its end and the next follows, and the last repeats or holds its last frame, standing. The clip that was on
 * stays under a new one until the new one has drawn, so nothing flickers in between.
 */
function Kappa({
  id,
  action,
  once,
  then,
  onReady,
}: {
  id: KappaId;
  action: KappaAction;
  once: boolean;
  then: KappaAction;
  onReady: () => void;
}) {
  const reduced = useSyncExternalStore(subscribeMotion, () => motionQuery().matches, () => false);
  const webm = useSyncExternalStore(noSubscribe, webmAlpha, () => true);
  const ext = webm ? "webm" : "webp";
  // `finished` is the move whose one play has ended; a new move starts it over.
  const [finished, setFinished] = useState<KappaAction | null>(null);
  const [current, setCurrent] = useState(action);
  if (current !== action) {
    setCurrent(action);
    setFinished(null);
  }
  const move = clipMove(id, reduced ? calmer(once && finished === action ? then : action) : once && finished === action ? then : action);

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

  // The clips of the move, the move after a one-off, and the joins of the walk: fetched before they are needed.
  useEffect(() => {
    const next: KappaClip[] = [...play.clips, clipMove(id, "idle"), clipMove(id, then)];
    if (move === "walk") next.push("walk_out");
    for (const c of next) clipFile(clipUrl(id, c, ext)).catch(() => {});
  }, [play, id, ext, then, move]);

  // A clip has ended: the next clip of the move, or, for a one-off, the move after it.
  const ended = (k: string) => {
    if (k !== key) return;
    if (!last) setPlay((p) => (`${p.n}.${p.step}` === k ? { ...p, step: p.step + 1 } : p));
    else if (once && current === action) setFinished(action);
  };

  // The clips on screen: the one playing, and under it the one before until the new one has drawn.
  const [layers, setLayers] = useState<{ key: string; clip: KappaClip; loop: boolean }[]>([]);
  const loop = last && LOOPING_CLIPS.has(clip) && !(once && clip === move && move === action);
  if (layers.at(-1)?.key !== key) setLayers((l) => [...l.slice(-1), { key, clip, loop }]);
  const drawn = (k: string) => {
    setLayers((l) => (l.at(-1)?.key === k ? l.slice(-1) : l));
    onReady();
  };

  return (
    <div className="absolute inset-0">
      {layers.map((l) => (
        <Clip key={l.key} id={id} clip={l.clip} ext={ext} loop={l.loop} onDrawn={() => drawn(l.key)} onEnded={() => ended(l.key)} />
      ))}
    </div>
  );
}

/** One clip, from its own object URL. A WebP tells nothing when it ends, so the clip's length stands in. */
function Clip({
  id,
  clip,
  ext,
  loop,
  onDrawn,
  onEnded,
}: {
  id: KappaId;
  clip: KappaClip;
  ext: "webm" | "webp";
  loop: boolean;
  onDrawn: () => void;
  onEnded: () => void;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const events = useRef({ onDrawn, onEnded });
  useEffect(() => {
    events.current = { onDrawn, onEnded };
  });
  useEffect(() => {
    let url: string | null = null;
    let gone = false;
    clipFile(clipUrl(id, clip, ext)).then(
      (blob) => {
        if (gone) return;
        url = URL.createObjectURL(blob);
        setSrc(url);
      },
      // Not fetched (offline): the clip counts as played, so the moves after it still come.
      () => gone || events.current.onEnded(),
    );
    return () => {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, clip, ext]);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (!started || ext === "webm" || loop) return;
    const t = setTimeout(() => events.current.onEnded(), CLIP_MS[clip]);
    return () => clearTimeout(t);
  }, [started, ext, loop, clip]);
  const start = () => {
    setStarted(true);
    // Shown once its first frame is on screen.
    requestAnimationFrame(() => requestAnimationFrame(() => events.current.onDrawn()));
  };
  if (!src) return null;
  const className = "absolute inset-0 size-full object-contain object-bottom";
  return ext === "webm" ? (
    <video src={src} data-clip={clip} autoPlay muted playsInline loop={loop} onPlaying={start} onEnded={() => events.current.onEnded()} className={className} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- an animated WebP from an object URL
    <img src={src} data-clip={clip} alt="" draggable={false} onLoad={start} className={className} />
  );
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
      <Mascot {...who} size={size} />
      <div className="relative mb-3 min-w-0 rounded-3xl bg-white px-5 py-4 text-[15px] font-semibold text-stone-800 shadow-[0_1px_2px_rgba(28,25,23,0.05),0_12px_32px_-14px_rgba(28,25,23,0.22)] ring-1 ring-stone-900/[0.06]">
        <span aria-hidden className="absolute -left-[7px] bottom-5 size-3.5 rotate-45 bg-white ring-1 ring-stone-900/[0.06] [clip-path:polygon(0_0,0_100%,100%_100%)]" />
        {children}
      </div>
    </div>
  );
}
