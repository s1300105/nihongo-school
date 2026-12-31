"use client";

import { useRef, useState } from "react";
import { Tile } from "@/components/game/ui";
import { NameButton } from "@/components/journey/introduction";
import { Mascot, type MascotProps } from "@/components/mascot";
import type { Friend, Guest } from "@/lib/friends";
import { CHARACTERS } from "@/lib/mascot";
import { TALES, type TaleId, YOKAI_ARE } from "@/lib/yokai-tales";

/** `met`: the town where the student met it. `heard`: the lessons may have used its name (its tale can be read), met or not.
 * `where`: the town to meet it in. */
type Known = { met: string | null; heard: boolean; where: string };
type Shown = Friend & Known;
type ShownGuest = Guest & Known;

/**
 * The friends' book, a page for each region: the chosen friend moves (one at a time on the screen) with its tale, the
 * others stand as small pictures. A friend heard of but not met yet is shown pale, with its tale and where to meet
 * it; one not heard of yet is a shadow, with only where to meet it (N4's guests: a round shadow in their town's
 * colour).
 */
export function FriendsBook({ friends, guests = [] }: { friends: Shown[]; guests?: readonly ShownGuest[] }) {
  const all = [...friends, ...guests];
  const [at, setAt] = useState<string>(() => (friends.find((f) => f.met) ?? friends[0]).id);
  const f = all.find((x) => x.id === at) ?? all[0];
  const summer = "town" in f;
  // On a phone the picture picked is below the card it opens: bring the card back into view.
  const card = useRef<HTMLDivElement>(null);
  const pick = (id: string) => {
    setAt(id);
    const top = card.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) card.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  return (
    <div className="space-y-4">
      <p className="font-semibold text-stone-600">{YOKAI_ARE}</p>
      <div ref={card} className="scroll-mt-24">
        <Tile className="flex flex-col items-center gap-3 p-5 text-center sm:flex-row sm:items-start sm:text-left">
          {f.met || f.heard ? (
            <Mascot key={f.id} {...({ character: f.id, action: "wave" } as MascotProps)} once size={150} />
          ) : (
            <Shadow f={f} size={150} />
          )}
          <div className="min-w-0 flex-1" aria-live="polite">
            {f.met || f.heard ? (
              <>
                <p className={`text-xs font-extrabold tracking-wider uppercase ${summer ? "text-[#2f8fc4]" : "text-kappa-strong"}`}>{f.role}</p>
                <div className="flex flex-wrap items-center justify-center gap-x-3 sm:justify-start">
                  <h2 className="text-2xl font-black">{f.name}</h2>
                  <NameButton ja={f.ja} name={f.name} />
                </div>
                <Tale id={f.id} about={f.about} />
                <p className="mt-3 text-sm font-bold text-stone-500">{f.met ? `Met in ${f.met}` : `Not met yet: look for ${f.name} in ${f.where}.`}</p>
              </>
            ) : (
              <>
                <h2 className="text-2xl font-black text-stone-400">Not met yet</h2>
                <p className="mt-1 font-semibold text-stone-500">A new friend is waiting in {f.where}.</p>
              </>
            )}
          </div>
        </Tile>
      </div>
      <h2 className="pt-1 text-xs font-extrabold tracking-wider text-[#b83b66] uppercase">N5 · By the River</h2>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {friends.map((x) => (
          <li key={x.id}>
            <Pick f={x} on={x.id === f.id} size={72} onPick={() => pick(x.id)} />
          </li>
        ))}
      </ul>
      {guests.length ? (
        <>
          <h2 className="pt-1 text-xs font-extrabold tracking-wider text-[#2f8fc4] uppercase">N4 · The Summer Coast</h2>
          <ul className="grid grid-cols-4 gap-3">
            {guests.map((x) => (
              <li key={x.id}>
                <Pick f={x} on={x.id === f.id} size={56} onPick={() => pick(x.id)} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

/** What the old tales say of a yokai (and where the tale is from), and what it is like on this journey. */
function Tale({ id, about }: { id: TaleId; about: string }) {
  const t = TALES[id];
  return (
    <dl className="mt-2 space-y-2 text-left text-sm leading-snug font-semibold text-stone-700 sm:text-[15px]">
      <div>
        <dt className="text-[11px] font-extrabold tracking-[0.12em] text-[#b83b66] uppercase">In the old tales</dt>
        <dd>
          {t.tale}
          <span className="mt-0.5 block text-xs font-bold text-stone-500">{t.from}</span>
        </dd>
      </div>
      <div>
        <dt className="text-[11px] font-extrabold tracking-[0.12em] text-[#2f7fae] uppercase">On your journey</dt>
        <dd>{about}</dd>
      </div>
    </dl>
  );
}

/** A friend's small picture in the book. */
function Pick({ f, on, size, onPick }: { f: Shown | ShownGuest; on: boolean; size: number; onPick: () => void }) {
  const known = !!f.met || f.heard;
  const guest = "town" in f;
  const picked = guest ? "border-[#2f8fc4] bg-[#2f8fc4]/10" : "border-kappa bg-kappa/10";
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={on}
      aria-label={known ? `${f.name}${f.met ? "" : " (not met yet)"}` : `Not met yet (${f.where})`}
      className={`flex w-full flex-col items-center gap-1 rounded-2xl border-2 p-2 transition ${on ? picked : "border-stone-200 bg-white hover:bg-stone-50"}`}
    >
      {known ? (
        // eslint-disable-next-line @next/next/no-img-element -- small stills
        <img src={CHARACTERS[f.id].still} alt="" style={{ width: size, height: size }} className={`object-contain object-bottom ${f.met ? "" : "opacity-50"}`} />
      ) : (
        <Shadow f={f} size={size} />
      )}
      <span className={`font-black ${guest ? "text-xs" : "text-sm"} ${f.met ? "text-stone-700" : "text-stone-400"}`}>{known ? f.name : guest ? `Town ${f.town}` : "?"}</span>
    </button>
  );
}

/** One not heard of yet: its dark shape, or for a guest a round shadow with a soft ring of its town's colour. */
function Shadow({ f, size }: { f: Shown | ShownGuest; size: number }) {
  if (!("town" in f)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a small still, as a shadow
      <img src={CHARACTERS[f.id].still} alt="" style={{ width: size, height: size }} className="object-contain object-bottom opacity-25 brightness-0" />
    );
  }
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full bg-stone-300/70 font-black text-white"
      style={{ width: size, height: size, boxShadow: `0 0 0 ${Math.max(3, size / 16)}px ${f.color}`, fontSize: size * 0.42 }}
    >
      ?
    </span>
  );
}
