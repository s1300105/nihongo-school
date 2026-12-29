"use client";

import { useEffect, useRef, useState } from "react";
import { listenOnce, recognizerClass, type Unheard } from "@/lib/listen";
import { holdMic, micMuted, micTrack } from "@/lib/open-mic";
import { stopSpeaking } from "./sound";

/** What the student is told when nothing was heard. */
export const UNHEARD: Record<Unheard, string> = {
  blocked: "Allow the microphone to answer by speaking.",
  silent: "I didn't hear anything. Try again.",
  unclear: "I couldn't make that out. Try again.",
  failed: "Something went wrong. Try again.",
};
/** The microphone sent no sound at all. */
const MUTED = "Your microphone is silent. Check that it is on, and which one your browser uses.";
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
    () => {
      const letGo = holdMic();
      return () => {
        cancel.current?.();
        cancel.current = null;
        letGo();
      };
    },
    [],
  );
  const listen = (on: { accept: (heard: string[]) => boolean; word?: boolean; onHeard: (heard: string[], right: boolean) => void; onUnheard: (why: Unheard, muted: string | null) => void }) => {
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
      word: on.word,
      track: micTrack,
      onReady: () => setMic("on"),
      onHeard: (heard, right) => (done(), on.onHeard(heard, right)),
      onUnheard: (why) => {
        done();
        on.onUnheard(why, null);
        if (why === "silent") void micMuted().then((muted) => muted && !cancel.current && on.onUnheard(why, MUTED));
      },
    });
  };
  return { mic, listen, hush, busy: () => cancel.current !== null };
}
