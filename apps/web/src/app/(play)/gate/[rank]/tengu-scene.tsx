"use client";

import { ArrowRight, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { btn } from "@/components/game/ui";
import { Mascot } from "@/components/mascot";
import { speak, stopSpeaking } from "@/components/play/sound";
import type { YokaiAction } from "@/lib/mascot";

/**
 * The tengu at his gate, saying a few lines one at a time (read aloud, with the English under each). After the last
 * line, what comes next (the buttons) shows. On the summit of Tengu's Pass, under the great red torii.
 */
export function TenguScene({
  lines,
  action = "idle",
  children,
}: {
  lines: readonly (readonly [string, string])[];
  action?: YokaiAction;
  children: React.ReactNode;
}) {
  const [at, setAt] = useState(0);
  const done = at >= lines.length - 1;
  const line = lines[Math.min(at, lines.length - 1)];
  useEffect(() => {
    const t = setTimeout(() => speak(line[0], false, "keita"), at === 0 ? 700 : 150);
    return () => {
      clearTimeout(t);
      stopSpeaking();
    };
  }, [line, at]);
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-end overflow-hidden bg-[linear-gradient(180deg,#bfe3f5_0%,#eaf5fb_45%,#fbf3ea_100%)] px-6 pb-10">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[12%] flex justify-center">
        {/* the great red torii on the summit */}
        <svg viewBox="0 0 200 140" className="w-[min(80vw,26rem)] opacity-90">
          <path d="M8 22 Q100 2 192 22 L188 34 Q100 16 12 34 Z" fill="#c8323c" />
          <rect x="22" y="40" width="156" height="10" rx="2" fill="#c8323c" />
          <rect x="40" y="28" width="12" height="112" fill="#b52a33" />
          <rect x="148" y="28" width="12" height="112" fill="#b52a33" />
          <rect x="94" y="36" width="12" height="16" fill="#3b2f2a" />
        </svg>
      </div>
      <div className="relative z-10 flex w-full max-w-md flex-col items-center gap-4 text-center">
        <Mascot character="tengu" action={action} once={action !== "idle"} size={200} />
        <button
          type="button"
          onClick={() => speak(line[0], false, "keita")}
          className="w-full rounded-3xl bg-white px-5 py-4 text-left shadow-[0_12px_32px_-14px_rgba(28,25,23,0.3)] ring-1 ring-stone-900/[0.06]"
        >
          <span className="flex items-start gap-3">
            <Volume2 className="mt-1 size-5 shrink-0 text-[#c8323c]" aria-hidden />
            <span className="min-w-0">
              <span lang="ja" className="jp block text-xl font-black break-words text-stone-800">
                {line[0]}
              </span>
              <span className="block font-bold text-stone-500">{line[1]}</span>
            </span>
          </span>
        </button>
        {done ? (
          <div className="flex w-full flex-col gap-3">{children}</div>
        ) : (
          <button type="button" onClick={() => setAt((n) => n + 1)} className={`${btn.white} w-full`}>
            Next <ArrowRight className="size-5" aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
