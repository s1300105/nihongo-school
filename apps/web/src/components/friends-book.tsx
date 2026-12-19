"use client";

import { useState } from "react";
import { Tile } from "@/components/game/ui";
import { Mascot } from "@/components/mascot";
import type { Friend } from "@/lib/friends";
import { CHARACTERS } from "@/lib/mascot";

type Shown = Friend & { met: string | null; hint: string };

/**
 * The friends' book: the chosen friend moves (one at a time on the screen), the others stand as small pictures. A
 * friend not met yet is a shadow, with only where to meet them.
 */
export function FriendsBook({ friends }: { friends: Shown[] }) {
  const [at, setAt] = useState(() => Math.max(0, friends.findIndex((f) => f.met)));
  const f = friends[at];
  return (
    <div className="space-y-4">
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
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {friends.map((x, i) => (
          <li key={x.id}>
            <button
              type="button"
              onClick={() => setAt(i)}
              aria-pressed={i === at}
              aria-label={x.met ? x.name : "Not met yet"}
              className={`flex w-full flex-col items-center gap-1 rounded-2xl border-2 p-2 transition ${i === at ? "border-kappa bg-kappa/10" : "border-stone-200 bg-white hover:bg-stone-50"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- small stills */}
              <img src={CHARACTERS[x.id].still} alt="" width={72} height={72} className={`size-[72px] object-contain object-bottom ${x.met ? "" : "opacity-25 brightness-0"}`} />
              <span className={`text-sm font-black ${x.met ? "text-stone-700" : "text-stone-400"}`}>{x.met ? x.name : "?"}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
