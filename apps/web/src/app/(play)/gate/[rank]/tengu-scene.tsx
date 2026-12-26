"use client";

import { ArrowRight, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Furigana } from "@/components/furigana";
import { btn } from "@/components/game/ui";
import { Mascot } from "@/components/mascot";
import { prepareTaps, speak, stopSpeaking } from "@/components/play/sound";
import type { YokaiAction } from "@/lib/mascot";

/**
 * The tengu at his gate, saying a few lines one at a time (read aloud, with the English under each). After the last
 * line, what comes next (the buttons) shows. Under the great red torii of the rank's gate (spring for N5, summer for N4).
 */
export function TenguScene({
  lines,
  action = "idle",
  background,
  children,
}: {
  lines: readonly (readonly [string, string])[];
  /** the still of the gate (GATE_BACKGROUND) */
  background: string;
  action?: YokaiAction;
  children: React.ReactNode;
}) {
  const [at, setAt] = useState(0);
  const done = at >= lines.length - 1;
  const line = lines[Math.min(at, lines.length - 1)];
  // On the last line the Next button goes away: focus moves to the line, with what comes next right after it.
  const said = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (at > 0 && done) said.current?.focus({ preventScroll: true });
  }, [at, done]);
  useEffect(() => prepareTaps(lines.map(([text]) => ({ text, voice: "keita" as const }))), [lines]);
  useEffect(() => {
    const t = setTimeout(() => speak(line[0], false, "keita"), at === 0 ? 700 : 150);
    return () => {
      clearTimeout(t);
      stopSpeaking();
    };
  }, [line, at]);
  // (above the development switch, which would sit on the words of a small screen)
  return (
    <div className="relative z-[55] flex min-h-dvh flex-col items-center justify-end overflow-hidden bg-[linear-gradient(180deg,#bfe3f5_0%,#eaf5fb_45%,#fbf3ea_100%)] px-6 pb-10">
      {/* the great red torii on the summit, over the sea of clouds (the town map's own torii; the clouds below hold the tengu and his words) */}
      {/* eslint-disable-next-line @next/next/no-img-element -- a still of the town */}
      <img
        src={background}
        alt=""
        aria-hidden
        decoding="async"
        className="pointer-events-none absolute inset-0 size-full object-cover object-top"
      />
      <div className="relative z-10 flex w-full max-w-md flex-col items-center gap-4 text-center">
        {/* (smaller on a short screen, so his words and the buttons fit under him) */}
        <div className="[@media(max-height:44rem)]:-mt-12 [@media(max-height:44rem)]:origin-bottom [@media(max-height:44rem)]:scale-75">
          <Mascot character="tengu" action={action} once={action !== "idle"} size={200} />
        </div>
        {/* (told here while Next keeps the focus; the last line is told by the focus) */}
        <span className="sr-only" aria-live="polite">
          {at > 0 && !done ? (
            <>
              <span lang="ja">{line[0]}</span> {line[1]}
            </>
          ) : null}
        </span>
        <button
          ref={said}
          type="button"
          onClick={() => speak(line[0], false, "keita")}
          className="w-full rounded-3xl bg-white px-5 py-4 text-left shadow-[0_12px_32px_-14px_rgba(28,25,23,0.3)] ring-1 ring-stone-900/[0.06]"
        >
          <span className="flex items-start gap-3">
            <Volume2 className="mt-1 size-5 shrink-0 text-[#c8323c]" aria-hidden />
            <span className="min-w-0">
              <span lang="ja" className="jp block text-xl font-black break-words text-stone-800">
                <Furigana text={line[0]} />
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
