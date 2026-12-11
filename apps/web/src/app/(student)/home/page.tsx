import { ArrowRight, Clock, Flame, Shield, Zap } from "lucide-react";
import Link from "next/link";
import { LessonPath } from "@/components/game/path";
import { FinalStop, RankHead } from "@/components/game/rank";
import { btn, Ring, Tile } from "@/components/game/ui";
import { Mascot, MascotSays } from "@/components/mascot";
import { requireSession } from "@/lib/auth";
import { tierOf } from "@/lib/game";
import { nextLesson } from "@/lib/path";
import { loadGame } from "@/lib/server/game";
import { loadPath } from "@/lib/server/path";
import { loadRankProgress } from "@/lib/server/rank";
import { startTalk } from "./actions";
import { ScrollToNext } from "./scroll-to-next";

type LeagueRow = { tier: number; place: number; name: string; xp: number; is_me: boolean };

export default async function Home({ searchParams }: { searchParams: Promise<{ talk?: string }> }) {
  const { talk } = await searchParams;
  const s = await requireSession();
  const { data: student } = await s.supabase.from("students").select("level, status").eq("id", s.userId).single();
  if (!student?.level) {
    return (
      <div className="flex flex-col items-center gap-6 py-10 text-center">
        <Mascot action="wave" once size={190} />
        <h1 className="text-3xl font-black">Let&apos;s find your level</h1>
        <p className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1 text-sm font-bold text-stone-600">
          <Clock className="size-4" aria-hidden /> 5 min
        </p>
        <Link href="/placement" className={btn.green}>
          Start <ArrowRight className="size-5" aria-hidden />
        </Link>
      </div>
    );
  }

  const [units, rank, { g }, { data: league }] = await Promise.all([
    loadPath(s, { rank: student.level }),
    loadRankProgress(s),
    loadGame(s),
    s.supabase.rpc("my_league"),
  ]);
  const next = nextLesson(units);
  const board = (league ?? []) as LeagueRow[];
  const me = board.find((r) => r.is_me);
  const tier = tierOf(g.league_tier);
  const goalMet = g.today_xp >= g.daily_goal;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="mx-auto w-full max-w-xl space-y-8">
        {rank ? <RankHead p={rank} /> : null}
        {talk ? <MascotSays action="sad">{talk}</MascotSays> : null}
        <LessonPath units={units} goal={rank ? <FinalStop p={rank} /> : undefined} startTalk={startTalk} />
        <ScrollToNext />
      </div>

      <aside className="hidden space-y-4 lg:block">
        <Tile className="flex items-center gap-4">
          <Ring value={g.today_xp} max={g.daily_goal} size={64} stroke={7}>
            <Zap className="size-6 text-xp" fill="currentColor" aria-hidden />
          </Ring>
          <div className="min-w-0">
            <p className="text-sm font-extrabold tracking-wide text-stone-400 uppercase">Daily goal</p>
            <p className="text-xl font-black">
              {g.today_xp}
              <span className="text-stone-400">/{g.daily_goal} XP</span>
            </p>
            {goalMet ? <p className="text-sm font-bold text-kappa-strong">Done for today!</p> : null}
          </div>
        </Tile>

        <Tile>
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 font-extrabold">
              <span className={`size-6 rounded-lg bg-gradient-to-br ${tier.color}`} aria-hidden /> {tier.name} league
            </p>
            <Link href="/leagues" className="text-sm font-extrabold text-sky uppercase">
              View
            </Link>
          </div>
          {board.length ? (
            <ol className="mt-3 space-y-1.5">
              {board.slice(0, 3).map((r) => (
                <li key={r.place} className={`flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm font-bold ${r.is_me ? "bg-kappa-soft text-kappa-strong" : ""}`}>
                  <span className="w-4 text-stone-400">{r.place}</span>
                  <span className="flex-1 truncate">{r.name}</span>
                  <span className="text-stone-500">{r.xp} XP</span>
                </li>
              ))}
              {me && me.place > 3 ? (
                <li className="flex items-center gap-3 rounded-xl bg-kappa-soft px-2 py-1.5 text-sm font-bold text-kappa-strong">
                  <span className="w-4">{me.place}</span>
                  <span className="flex-1 truncate">{me.name}</span>
                  <span>{me.xp} XP</span>
                </li>
              ) : null}
            </ol>
          ) : (
            <p className="mt-3 flex items-center gap-2 text-sm font-bold text-stone-500">
              <Shield className="size-4" aria-hidden /> Earn XP to join this week&apos;s league.
            </p>
          )}
        </Tile>

        <Tile className="flex items-center gap-3">
          <Mascot character="chochin" action={g.practiced_today ? "fun" : "sleep"} size={76} />
          <div>
            <p className="flex items-center gap-1.5 text-lg font-black text-flame">
              <Flame className="size-5" fill={g.practiced_today ? "currentColor" : "none"} aria-hidden /> {g.streak} day streak
            </p>
            <p className="text-sm font-bold text-stone-500">{g.practiced_today ? "See you tomorrow!" : next ? "One lesson keeps it going." : "Practice keeps it going."}</p>
          </div>
        </Tile>
      </aside>
    </div>
  );
}
