"use client";

import { useState } from "react";
import { Tile } from "@/components/game/ui";
import { Mascot } from "@/components/mascot";
import type { Friend, Guest } from "@/lib/friends";
import { CHARACTERS, type CharacterId } from "@/lib/mascot";

type Shown = Friend & { met: string | null; hint: string };
type ShownGuest = Guest & { met: string | null };

/**
 * The friends' book, a page for each region: the chosen friend moves (one at a time on the screen), the others stand
 * as small pictures. A friend not met yet is a shadow, with only where to meet them. N4's guests not met yet are
 * round shadows in their town's colour.
 */
export function FriendsBook({ friends, guests = [] }: { friends: Shown[]; guests?: readonly ShownGuest[] }) {
  const [at, setAt] = useState(() => Math.max(0, friends.findIndex((f) => f.met)));
  const [guestAt, setGuestAt] = useState<number | null>(null);
  const f = friends[at];
  const g = guestAt === null ? null : guests[guestAt];
  return (
    <div className="space-y-4">
      {g?.met ? (
        <Tile className="flex flex-col items-center gap-3 p-5 text-center sm:flex-row sm:text-left">
          <Mascot key={g.id} character={g.id as CharacterId} action="wave" once size={150} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold tracking-wider text-[#2f8fc4] uppercase">{g.role}</p>
            <h2 className="text-2xl font-black">
              {g.name} <span lang="ja" className="jp text-lg font-bold text-stone-400">{g.ja}</span>
            </h2>
            <p className="mt-2 text-sm font-bold text-stone-400">Met in {g.met}</p>
          </div>
        </Tile>
      ) : g ? (
        <Tile className="flex flex-col items-center gap-3 p-5 text-center sm:flex-row sm:text-left">
          <GuestShadow color={g.color} size={150} />
          <div className="min-w-0 flex-1">
            <h2 className="text-2xl font-black text-stone-400">Not met yet</h2>
            <p className="mt-1 font-semibold text-stone-500">
              A new friend waits in {g.home}, on the summer coast (N4, town {g.town}).
            </p>
          </div>
        </Tile>
      ) : (
      <Tile className="flex flex-col items-center gap-3 p-5 text-center sm:flex-row sm:text-left">
        {f.met ? (
          <Mascot key={f.id} character={f.id} action="wave" once size={150} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- a small still, as a shadow
          <img src={CHARACTERS[f.id].still} alt="" width={150} height={150} className="size-[150px] object-contain object-bottom opacity-25 brightness-0" />
        )}
        <div className="min-w-0 flex-1">
          {f.met ? (
            <>
              <p className="text-xs font-extrabold tracking-wider text-kappa-strong uppercase">{f.role}</p>
              <h2 className="text-2xl font-black">
                {f.name} <span lang="ja" className="jp text-lg font-bold text-stone-400">{f.ja}</span>
              </h2>
              <p className="mt-1 font-semibold text-stone-600">{f.about}</p>
              <p className="mt-2 text-sm font-bold text-stone-400">Met in {f.met}</p>
            </>
          ) : (
            <>
              <h2 className="text-2xl font-black text-stone-400">Not met yet</h2>
              <p className="mt-1 font-semibold text-stone-500">Keep going: a new friend is waiting{f.hint ? ` by ${f.hint}` : ""}.</p>
            </>
          )}
        </div>
      </Tile>
      )}
      <h3 className="pt-1 text-xs font-extrabold tracking-wider text-[#b83b66] uppercase">N5 · By the River</h3>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {friends.map((x, i) => (
          <li key={x.id}>
            <button
              type="button"
              onClick={() => {
                setAt(i);
                setGuestAt(null);
              }}
              aria-pressed={guestAt === null && i === at}
              aria-label={x.met ? x.name : "Not met yet"}
              className={`flex w-full flex-col items-center gap-1 rounded-2xl border-2 p-2 transition ${guestAt === null && i === at ? "border-kappa bg-kappa/10" : "border-stone-200 bg-white hover:bg-stone-50"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- small stills */}
              <img src={CHARACTERS[x.id].still} alt="" width={72} height={72} className={`size-[72px] object-contain object-bottom ${x.met ? "" : "opacity-25 brightness-0"}`} />
              <span className={`text-sm font-black ${x.met ? "text-stone-700" : "text-stone-400"}`}>{x.met ? x.name : "?"}</span>
            </button>
          </li>
        ))}
      </ul>
      {guests.length ? (
        <>
          <h3 className="pt-1 text-xs font-extrabold tracking-wider text-[#2f8fc4] uppercase">N4 · The Summer Coast</h3>
          <ul className="grid grid-cols-4 gap-3">
            {guests.map((x, i) => (
              <li key={x.id}>
                <button
                  type="button"
                  onClick={() => setGuestAt(i)}
                  aria-pressed={guestAt === i}
                  aria-label={x.met ? x.name : `Not met yet (${x.home})`}
                  className={`flex w-full flex-col items-center gap-1 rounded-2xl border-2 p-2 transition ${guestAt === i ? "border-[#2f8fc4] bg-[#2f8fc4]/10" : "border-stone-200 bg-white hover:bg-stone-50"}`}
                >
                  {x.met ? (
                    // eslint-disable-next-line @next/next/no-img-element -- small stills
                    <img src={CHARACTERS[x.id as CharacterId].still} alt="" width={56} height={56} className="size-14 object-contain object-bottom" />
                  ) : (
                    <GuestShadow color={x.color} size={56} />
                  )}
                  <span className={`text-xs font-black ${x.met ? "text-stone-700" : "text-stone-400"}`}>{x.met ? x.name : `Town ${x.town}`}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

/** A guest not met yet: a round shadow with a soft ring of its town's colour. */
function GuestShadow({ color, size }: { color: string; size: number }) {
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full bg-stone-300/70 font-black text-white"
      style={{ width: size, height: size, boxShadow: `0 0 0 ${Math.max(3, size / 16)}px ${color}`, fontSize: size * 0.42 }}
    >
      ?
    </span>
  );
}
