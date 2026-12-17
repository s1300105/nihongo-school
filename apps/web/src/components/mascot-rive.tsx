"use client";

/**
 * A character drawn from kappa.riv with Rive: for guest yokai that have no clips. Loaded on its own (next/dynamic
 * in mascot.tsx), so pages with only the regular five never fetch the Rive runtime.
 */

import { useEffect, useState, useSyncExternalStore } from "react";
import { Alignment, Fit, Layout, RuntimeLoader, useRive, useViewModelInstanceEnum } from "@rive-app/react-canvas-lite";
import { calmer, CHARACTERS, type CharacterId, type KappaAction, KAPPA_LOOP_MS, KAPPA_PROPERTY, KAPPA_RIV } from "@/lib/mascot";
import { motionQuery, RIVE_WASM, subscribeMotion } from "./mascot";

RuntimeLoader.setWasmUrl(RIVE_WASM);
const LAYOUT = new Layout({ fit: Fit.Contain, alignment: Alignment.BottomCenter });

export default function Character({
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
