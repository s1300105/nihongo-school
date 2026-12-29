"use client";

import { useEffect, useRef, useState } from "react";
import { listenOnce, recognizerClass, type Unheard } from "@/lib/listen";
import { stopSpeaking } from "./sound";

/** What the student is told when nothing was heard. */
export const UNHEARD: Record<Unheard, string> = {
  blocked: "Allow the microphone to answer by speaking.",
  silent: "I didn't hear anything. Try again.",
  failed: "Something went wrong. Try again.",
};
/** Under the microphone while it opens, then once it hears. */
export const MIC_LABEL = { opening: "Wait a moment…", on: "Speak now" } as const;

/** The microphone of a screen: "opening" until it hears (do not speak yet), then "on". */
export function useMic() {
  const [mic, setMic] = useState<"off" | "opening" | "on">("off");
  const cancel = useRef<(() => void) | null>(null);
  const hush = () => {
    cancel.current?.();
    cancel.current = null;
    setMic("off");
  };
  useEffect(
    () => () => {
      cancel.current?.();
      cancel.current = null;
    },
    [],
  );
  const listen = (on: { accept: (heard: string[]) => boolean; onHeard: (heard: string[], right: boolean) => void; onUnheard: (why: Unheard) => void }) => {
    const R = recognizerClass();
    if (!R) return;
    hush();
    stopSpeaking();
    setMic("opening");
    const done = () => {
      cancel.current = null;
      setMic("off");
    };
    cancel.current = listenOnce(R, {
      accept: on.accept,
      onReady: () => setMic("on"),
      onHeard: (heard, right) => (done(), on.onHeard(heard, right)),
      onUnheard: (why) => (done(), on.onUnheard(why)),
    });
  };
  return { mic, listen, hush, busy: () => cancel.current !== null };
}
