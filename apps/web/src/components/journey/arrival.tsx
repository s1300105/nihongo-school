"use client";

import { ArrowRight, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Furigana } from "@/components/furigana";
import { Mascot, type MascotProps } from "@/components/mascot";
import { speak, stopSpeaking } from "@/components/play/sound";
import { ARRIVALS, voiceOfCaller } from "@/lib/speech";

/**
 * On first coming into a town (after the trip and the walk in): the town's host says a word or two of welcome, one
 * line at a time, read aloud with the English under it (docs/ゲームと学び方.md, 町に着いたとき). Over the bottom of
 * the map, where the lesson card shows once it is closed.
 */
export function ArrivalGreeting({ rank = "n5", town, onDone }: { rank?: "n5" | "n4"; town: number; onDone: () => void }) {
  const said = ARRIVALS[rank][town];
  const [at, setAt] = useState(0);
  const line = said?.lines[Math.min(at, said.lines.length - 1)];
  const voice = voiceOfCaller(said?.who ?? "kappa");
  useEffect(() => {
    if (!line) return;
    const t = setTimeout(() => speak(line[0], false, voice), at === 0 ? 400 : 150);
    return () => {
      clearTimeout(t);
      stopSpeaking();
    };
  }, [line, at, voice]);
  if (!said || !line) return null;
  const last = at >= said.lines.length - 1;
  return (
    <div
      role="dialog"
      aria-label="Welcome"
      className="animate-rise absolute inset-x-3 bottom-3 mx-auto flex max-w-md items-end gap-2 rounded-[1.75rem] bg-white/85 p-2.5 shadow-[0_18px_40px_-14px_rgba(15,23,42,0.45)] ring-1 ring-white/70 backdrop-blur-xl sm:bottom-4"
    >
      {/* (Next keeps the focus: each line is told from here) */}
      <span className="sr-only" aria-live="polite">
        <span lang="ja">{line[0]}</span> {line[1]}
      </span>
      <div className="-mt-10 shrink-0">
        <Mascot {...({ character: said.who, action: at === 0 ? "wave" : "idle" } as MascotProps)} once={at === 0} size={84} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 py-1">
        <button type="button" onClick={() => speak(line[0], false, voice)} className="flex items-start gap-2 text-left" aria-label={`Hear it again: ${line[1]}`}>
          <Volume2 className="mt-1 size-4 shrink-0 text-stone-400" aria-hidden />
          <span className="min-w-0">
            <span lang="ja" className="jp block text-lg leading-snug font-black break-words text-stone-800">
              <Furigana text={line[0]} />
            </span>
            <span className="block text-sm font-bold text-stone-500">{line[1]}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => (last ? onDone() : setAt((n) => n + 1))}
          className="flex h-11 items-center justify-center gap-1.5 self-end rounded-2xl bg-gradient-to-b from-[#2bbf76] to-[#1b9a5b] px-5 text-[15px] font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]"
          autoFocus
        >
          {last ? "Let's go" : "Next"}
          <ArrowRight className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
