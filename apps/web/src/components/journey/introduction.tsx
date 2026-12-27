"use client";

import { Volume2 } from "lucide-react";
import { Furigana } from "@/components/furigana";
import { prepareSpeech, speak } from "@/components/play/sound";
import { whoIs } from "@/lib/friends";
import type { TaleId } from "@/lib/yokai-tales";
import { BrushNext, WASHI, WASHI_QUIET } from "./washi";

/**
 * A yokai on the road that the student has never talked with (docs/ゲームと学び方.md, 妖怪の紹介): its name and one line,
 * over the bottom of the scene, then the talk. The old tales and the rest are in the friends' book.
 */
export function Introduction({ id, onTalk, onLeave }: { id: TaleId; onTalk: () => void; onLeave: () => void }) {
  const f = whoIs(id);
  return (
    <div
      role="dialog"
      aria-label={`Meet ${f.name}`}
      className={`animate-rise absolute inset-x-3 bottom-[calc(9vh+12px)] z-20 mx-auto max-w-md p-4 pb-3 flat:bottom-3 ${WASHI}`}
    >
      <div className="flex flex-wrap items-center gap-x-3">
        <h2 className="text-xl leading-tight font-black">{f.name}</h2>
        <NameButton ja={f.ja} name={f.name} />
      </div>
      <p className="mt-1 text-[15px] leading-snug font-bold">{f.short}</p>
      <div className="mt-1 flex items-center justify-between gap-3">
        <button type="button" onClick={onLeave} className={`px-1 py-2 text-sm font-extrabold underline-offset-2 hover:underline ${WASHI_QUIET}`}>
          Walk on
        </button>
        <BrushNext label="Talk" onClick={onTalk} />
      </div>
    </div>
  );
}

/** The name in Japanese; a press reads it aloud. */
export function NameButton({ ja, name }: { ja: string; name: string }) {
  return (
    <button type="button" onPointerEnter={() => prepareSpeech(ja)} onClick={() => speak(ja)} aria-label={`Hear the name: ${name}`} className="-ml-1 flex items-center gap-1.5 rounded-lg px-1 py-0.5 text-stone-500 hover:bg-stone-100">
      <Volume2 className="size-4 shrink-0" aria-hidden />
      <span lang="ja" className="jp text-base font-bold">
        <Furigana text={ja} />
      </span>
    </button>
  );
}
