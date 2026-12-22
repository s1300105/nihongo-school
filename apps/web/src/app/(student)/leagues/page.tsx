import { ChevronDown, ChevronUp, Lock } from "lucide-react";
import Link from "next/link";
import { btn, Tile } from "@/components/game/ui";
import { Mascot } from "@/components/mascot";
import { requireSession } from "@/lib/auth";
import { leagueMoves, TIERS, tierOf } from "@/lib/game";
import { loadGame } from "@/lib/server/game";
import { must } from "@/lib/server/rows";

type Row = { tier: number; week_start: string; place: number; name: string; xp: number; is_me: boolean };

const daysLeft = (weekStart: string) => {
  const end = new Date(`${weekStart}T00:00:00Z`).getTime() + 7 * 86_400_000;
  return Math.max(0, Math.ceil((end - Date.now()) / 86_400_000));
};

/** This week's league: everyone in the group by XP, with the lines for going up and down. */
export default async function Leagues() {
  const s = await requireSession();
  const [{ data }, { g }, { data: last }] = await Promise.all([must(s.supabase.rpc("my_league")), loadGame(s), s.supabase.rpc("my_last_league")]);
  const board = (data ?? []) as Row[];
  const tier = tierOf(g.league_tier);
  const { up, down } = leagueMoves(board.length);
  const prev = ((last ?? []) as { place: number; result: string; tier: number }[])[0];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* The tiers, the student's lit up */}
      <ol className="flex items-end justify-center gap-2 sm:gap-3 narrow:gap-1" aria-label="League tiers">
        {TIERS.map((t, i) => {
          const mine = i === g.league_tier;
          const reached = i <= g.league_tier;
          return (
            <li key={t.name} className="flex min-w-0 flex-col items-center gap-1">
              <span
                className={`flex max-w-full items-center justify-center rounded-2xl bg-gradient-to-br ${reached ? t.color : "from-stone-200 to-stone-300"} ${mine ? "size-16 shadow-[0_5px_0_rgb(0_0_0/0.15)] ring-4 ring-white" : "size-10 opacity-80"}`}
              >
                {!reached ? <Lock className="size-4 text-stone-400" aria-hidden /> : null}
              </span>
              {mine ? <span className={`text-sm font-black ${t.text}`}>{t.name}</span> : null}
              <span className="sr-only">{mine ? "(your league)" : `${t.name}${reached ? "" : " (not reached yet)"}`}</span>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-col items-center text-center">
        <Mascot character="kitsune" action={board.length ? "wave" : "think"} once={board.length > 0} size={130} />
        <h1 className="text-3xl font-black">{tier.name} league</h1>
        <p className="mt-1 font-bold text-stone-500">
          {board.length ? `Top ${up} move up · ${daysLeft(board[0].week_start)} days left` : "Earn XP this week to join."}
        </p>
        {prev ? (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-stone-100 px-3 py-1 text-sm font-bold text-stone-600">
            Last week: #{prev.place} {prev.result === "up" ? "· moved up" : prev.result === "down" ? "· moved down" : ""}
          </p>
        ) : null}
      </div>

      {board.length ? (
        <Tile className="p-2 sm:p-3">
          <ol>
            {board.map((r, i) => {
              const promote = i < up && r.xp > 0;
              const demote = i >= board.length - down;
              return (
                <li key={r.place}>
                  {i === up && up > 0 ? (
                    <p className="my-1 flex items-center justify-center gap-1 text-xs font-extrabold tracking-wider text-kappa uppercase">
                      <ChevronUp className="size-4" aria-hidden /> Move up zone
                    </p>
                  ) : null}
                  {down > 0 && i === board.length - down ? (
                    <p className="my-1 flex items-center justify-center gap-1 text-xs font-extrabold tracking-wider text-rose-500 uppercase">
                      <ChevronDown className="size-4" aria-hidden /> Move down zone
                    </p>
                  ) : null}
                  <div className={`flex flex-wrap items-center justify-end gap-x-4 rounded-2xl px-3 py-3 narrow:gap-x-2.5 narrow:px-1.5 ${r.is_me ? "bg-kappa-soft" : ""}`}>
                    <span className={`w-6 text-center text-lg font-black ${promote ? "text-kappa" : demote ? "text-rose-500" : "text-stone-400"}`}>{r.place}</span>
                    <span className={`flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-black text-white ${r.is_me ? "bg-kappa" : "bg-stone-300"}`}>{r.name.slice(0, 1)}</span>
                    <span className={`min-w-[5rem] flex-1 font-extrabold break-words ${r.is_me ? "text-kappa-strong" : ""}`}>{r.is_me ? `${r.name} (you)` : r.name}</span>
                    <span className="shrink-0 font-bold text-stone-500">{r.xp} XP</span>
                  </div>
                </li>
              );
            })}
          </ol>
        </Tile>
      ) : (
        <div className="flex flex-col items-center gap-4 py-6">
          <p className="font-bold text-stone-500">Finish a lesson to start this week&apos;s league.</p>
          <Link href="/home" className={btn.green}>
            Go to a lesson
          </Link>
        </div>
      )}
    </div>
  );
}
