"use client";

import { ArrowRight, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Furigana } from "@/components/furigana";
import { Mascot, type MascotProps } from "@/components/mascot";
import { speak, stopSpeaking } from "@/components/play/sound";
import { type Introduction as Who, whoIs } from "@/lib/friends";
import { CHARACTERS } from "@/lib/mascot";
import { TALES, type TaleId, YOKAI_ARE } from "@/lib/yokai-tales";

type Page = { kind: "meet"; id: TaleId } | { kind: "names"; ids: TaleId[] };

/**
 * On first coming into a town: its yokai is introduced, before the lessons use its name (docs/ゲームと学び方.md,
 * 妖怪の紹介). One card at a time over the bottom of the map, where the lesson card shows once it is closed: the old
 * tale and what it is like here; then, where the lessons speak of others too, their names with a line each. The same
 * text is in the friends' book, to read again.
 */
export function Introduction({ who, onDone }: { who: Who; onDone: () => void }) {
  const [first, ...rest] = who.meet;
  const pages: Page[] = [
    { kind: "meet", id: first },
    ...(who.names.length ? [{ kind: "names", ids: who.names } as const] : []),
    ...rest.map((id) => ({ kind: "meet", id }) as const),
  ];
  const [at, setAt] = useState(0);
  const page = pages[at];
  const last = at >= pages.length - 1;
  useEffect(() => stopSpeaking, []);
  return (
    <div
      role="dialog"
      aria-label={page.kind === "meet" ? `Meet ${whoIs(page.id).name}` : "Names you will hear"}
      className="animate-rise absolute inset-x-3 bottom-3 mx-auto flex max-h-[calc(100%-4.5rem)] max-w-md flex-col rounded-[1.75rem] bg-white/92 p-4 flat:z-30 flat:max-h-[calc(100%-1.5rem)] flat:max-w-xl flat:flex-row flat:gap-4 flat:p-3 shadow-[0_18px_40px_-14px_rgba(15,23,42,0.45)] ring-1 ring-white/70 backdrop-blur-xl sm:bottom-4"
    >
      {/* (Next keeps the focus: each new page is told from here) */}
      <div aria-live="polite" className="min-h-0 flat:flex-1 overflow-y-auto">
        <div key={at}>{page.kind === "meet" ? <Meet id={page.id} opening={at === 0 && page.id === "kappa"} /> : <Names ids={page.ids} />}</div>
      </div>
      <div className="mt-3 flex shrink-0 items-center justify-between gap-3 flat:mt-0 flat:max-w-32 flat:flex-col flat:justify-end">
        {last ? (
          <p className="text-xs font-bold text-stone-500">Read it again any time in Friends.</p>
        ) : (
          <button type="button" onClick={onDone} className="px-1 py-2 text-sm font-extrabold text-stone-500 underline-offset-2 hover:underline">
            Skip
          </button>
        )}
        <button
          type="button"
          onClick={() => (last ? onDone() : setAt((n) => n + 1))}
          className="flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-b from-[#2bbf76] to-[#1b9a5b] px-5 text-[15px] font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]"
          autoFocus
        >
          {last ? "Let's go" : "Next"}
          <ArrowRight className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

function Meet({ id, opening }: { id: TaleId; opening: boolean }) {
  const f = whoIs(id);
  return (
    <>
      {opening ? <p className="mb-1 text-sm leading-snug font-bold text-stone-600">{YOKAI_ARE}</p> : null}
      <div className="flex items-center gap-3">
        <Mascot {...({ character: id, action: "wave" } as MascotProps)} once size={80} />
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold tracking-[0.12em] text-emerald-700 uppercase">{f.role}</p>
          <h2 className="text-xl leading-tight font-black text-stone-800">{f.name}</h2>
          <NameButton ja={f.ja} name={f.name} />
        </div>
      </div>
      <Tale id={id} about={f.about} />
    </>
  );
}

/** The name in Japanese; a press reads it aloud. */
export function NameButton({ ja, name }: { ja: string; name: string }) {
  return (
    <button type="button" onClick={() => speak(ja)} aria-label={`Hear the name: ${name}`} className="-ml-1 flex items-center gap-1.5 rounded-lg px-1 py-0.5 text-stone-500 hover:bg-stone-100">
      <Volume2 className="size-4 shrink-0" aria-hidden />
      <span lang="ja" className="jp text-base font-bold">
        <Furigana text={ja} />
      </span>
    </button>
  );
}

/** What the old tales say of a yokai, and what it is like on this journey. `source`: where the tale is from, too (the
 * friends' book; the card on a phone's map has no room for it). */
export function Tale({ id, about, source = false }: { id: TaleId; about: string; source?: boolean }) {
  const t = TALES[id];
  return (
    <dl className="mt-2 space-y-2 text-left text-sm leading-snug font-semibold text-stone-700 sm:text-[15px]">
      <div>
        <dt className="text-[11px] font-extrabold tracking-[0.12em] text-[#b83b66] uppercase">In the old tales</dt>
        <dd>
          {t.tale}
          {source ? <span className="mt-0.5 block text-xs font-bold text-stone-500">{t.from}</span> : null}
        </dd>
      </div>
      <div>
        <dt className="text-[11px] font-extrabold tracking-[0.12em] text-[#2f7fae] uppercase">On your journey</dt>
        <dd>{about}</dd>
      </div>
    </dl>
  );
}

function Names({ ids }: { ids: TaleId[] }) {
  return (
    <>
      <h2 className="text-xl leading-tight font-black text-stone-800">Names you will hear</h2>
      <p className="mt-0.5 text-sm font-bold text-stone-600">Your lessons talk about these yokai too. You will meet them further on.</p>
      <ul className="mt-2 space-y-2">
        {ids.map((id) => {
          const f = whoIs(id);
          return (
            <li key={id} className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- small stills */}
              <img src={CHARACTERS[id].still} alt="" width={56} height={46} className="h-[46px] w-14 shrink-0 object-contain object-bottom" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2">
                  <span className="font-black text-stone-800">{f.name}</span>
                  <NameButton ja={f.ja} name={f.name} />
                </div>
                <p className="text-sm leading-snug font-semibold text-stone-600">{SHORT[id]}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** A line each for the regular friends, before their own town introduces them in full. */
const SHORT: Partial<Record<TaleId, string>> = {
  tanuki: "A shape-changer with a round belly, who keeps a shop.",
  kitsune: "A clever white fox, who teaches Japanese.",
  chochin: "A paper lantern come to life, who loves festivals.",
  tengu: "The long-nosed master, who lives up on the mountain.",
};
