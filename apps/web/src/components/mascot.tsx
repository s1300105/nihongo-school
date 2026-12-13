"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { preload } from "react-dom";
import { Alignment, Fit, Layout, RuntimeLoader, useRive, useViewModelInstanceEnum } from "@rive-app/react-webgl2";
import {
  calmer,
  CHARACTERS,
  type CharacterId,
  type KappaAction,
  KAPPA_HEIGHT,
  KAPPA_LOOP_MS,
  KAPPA_PROPERTY,
  KAPPA_RIV,
  KAPPA_WIDTH,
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
  // Start fetching the engine and the animation (one file for every character) with the page.
  preload(RIVE_WASM, { as: "fetch", crossOrigin: "anonymous" });
  preload(KAPPA_RIV, { as: "fetch", crossOrigin: "anonymous" });
  // Rive draws in the browser only. Until it has drawn, the character stands still in a picture.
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
          <Character key={character} character={character} action={action} once={once} then={then} onReady={() => setReady(character)} />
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
