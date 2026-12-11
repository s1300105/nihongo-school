"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { preload } from "react-dom";
import { Alignment, Fit, Layout, RuntimeLoader, useRive, useViewModelInstanceEnum } from "@rive-app/react-webgl2";
import {
  calmer,
  type KappaAction,
  KAPPA_ARTBOARD,
  KAPPA_HEIGHT,
  KAPPA_LOOP_MS,
  KAPPA_MACHINE,
  KAPPA_PROPERTY,
  KAPPA_RIV,
  KAPPA_STILL,
  KAPPA_WIDTH,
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

/**
 * The mascot, animated. `action` picks the move; with `once`, it plays one loop and then does `then`.
 * Purely decorative, so hidden from screen readers. `size` is the width; the height follows the artboard.
 */
export function Mascot({
  action = "idle",
  once = false,
  then = "idle",
  size = 96,
  className = "",
}: {
  action?: KappaAction;
  once?: boolean;
  then?: KappaAction;
  size?: number;
  className?: string;
}) {
  // Start fetching the engine and the animation with the page, before any script runs.
  preload(RIVE_WASM, { as: "fetch", crossOrigin: "anonymous" });
  preload(KAPPA_RIV, { as: "fetch", crossOrigin: "anonymous" });
  // Rive draws in the browser only. Until it has drawn, the mascot stands still in a picture.
  const client = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [ready, setReady] = useState(false);
  return (
    <div
      aria-hidden
      className={`pointer-events-none relative shrink-0 select-none ${className}`}
      style={{ width: size, aspectRatio: `${KAPPA_WIDTH} / ${KAPPA_HEIGHT}` }}
    >
      {ready ? null : (
        // eslint-disable-next-line @next/next/no-img-element -- a small still, shown only while the animation loads
        <img src={KAPPA_STILL} alt="" draggable={false} className="absolute inset-0 size-full object-contain object-bottom" />
      )}
      {client ? (
        <div className={`absolute inset-0 ${ready ? "" : "opacity-0"}`}>
          <Kappa action={action} once={once} then={then} onReady={() => setReady(true)} />
        </div>
      ) : null}
    </div>
  );
}

function Kappa({ action, once, then, onReady }: { action: KappaAction; once: boolean; then: KappaAction; onReady: () => void }) {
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
    artboard: KAPPA_ARTBOARD,
    stateMachines: KAPPA_MACHINE,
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
  const shown = once && finished === action ? then : action;

  useEffect(() => {
    setValue(reduced ? calmer(shown) : shown);
  }, [shown, reduced, setValue]);

  return <RiveComponent />;
}

/** The mascot saying something, in a speech bubble beside it. */
export function MascotSays({
  action = "idle",
  once = false,
  size = 80,
  children,
  className = "",
}: {
  action?: KappaAction;
  once?: boolean;
  size?: number;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex items-end gap-3 ${className}`}>
      <Mascot action={action} once={once} size={size} />
      <div className="relative mb-3 rounded-2xl border-2 border-stone-200 bg-white px-4 py-3 text-[15px] font-semibold text-stone-800">
        <span aria-hidden className="absolute -left-[9px] bottom-4 size-4 rotate-45 border-b-2 border-l-2 border-stone-200 bg-white" />
        {children}
      </div>
    </div>
  );
}
