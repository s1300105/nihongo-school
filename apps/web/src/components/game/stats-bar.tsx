import { Flame, Search, Snowflake, Zap } from "lucide-react";
import Link from "next/link";
import { Pop } from "@/components/pop";
import { boostLeft, type Game, tierOf } from "@/lib/game";
import { coins } from "@/lib/mascot";
import { btn, Cucumber, Ring } from "./ui";

const chip = "flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[15px] font-extrabold hover:bg-stone-100";

/** The top of every student page: the streak, cucumbers, today's goal and the league; each opens its details. */
export function StatsBar({ g, week }: { g: Game; week: { day: string; xp: number; label: string }[] }) {
  const boost = boostLeft(g.xp_boost_until);
  const tier = tierOf(g.league_tier);
  return (
    <div className="game flex items-center gap-1">
      <Link href="/vocabulary" aria-label="Look up a word" className={`${chip} narrow:hidden text-stone-500`}>
        <Search className="size-5" strokeWidth={2.6} aria-hidden />
      </Link>
      <Pop
        label={`${g.streak} day streak`}
        side="end"
        panelClass="w-80"
        buttonClass="rounded-xl"
        trigger={
          <span className={`${chip} ${g.practiced_today ? "text-flame" : "text-stone-400"}`}>
            <Flame className="size-5" fill={g.practiced_today ? "currentColor" : "none"} aria-hidden /> {g.streak}
          </span>
        }
      >
        <div className="game rounded-3xl border-2 border-stone-200 bg-white p-5 shadow-[var(--shadow-lift)]">
          <p className="flex items-center gap-2 text-2xl font-black text-flame">
            <Flame className="size-7" fill="currentColor" aria-hidden /> {g.streak} day{g.streak === 1 ? "" : "s"}
          </p>
          <ol className="mt-4 flex justify-between">
            {week.map((d) => (
              <li key={d.day} className="flex flex-col items-center gap-1 text-xs font-bold text-stone-400">
                <span className={`flex size-8 items-center justify-center rounded-full ${d.xp > 0 ? "bg-flame text-white" : "bg-stone-100"}`}>
                  {d.xp > 0 ? <Flame className="size-4" fill="currentColor" aria-hidden /> : null}
                </span>
                {d.label}
              </li>
            ))}
          </ol>
          {g.streak_freezes ? (
            <p className="mt-4 flex items-center gap-2 rounded-2xl bg-sky-50 px-3 py-2 text-sm font-bold text-sky-700">
              <Snowflake className="size-4" aria-hidden /> {g.streak_freezes} freeze{g.streak_freezes === 1 ? "" : "s"} ready
            </p>
          ) : null}
        </div>
      </Pop>

      <Pop
        label={coins(g.coins)}
        side="end"
        panelClass="w-72"
        buttonClass="rounded-xl"
        trigger={
          <span className={`${chip} text-kappa-strong`}>
            <Cucumber className="size-6" /> {g.coins}
          </span>
        }
      >
        <div className="game rounded-3xl border-2 border-stone-200 bg-white p-5 shadow-[var(--shadow-lift)]">
          <p className="flex items-center gap-2 text-2xl font-black text-kappa-strong">
            <Cucumber className="size-7" /> {g.coins}
          </p>
          <Link href="/shop" className={`${btn.green} mt-4 w-full`}>
            Shop
          </Link>
        </div>
      </Pop>

      <Pop
        label="Daily goal"
        side="end"
        panelClass="w-72"
        buttonClass="rounded-xl"
        trigger={
          <span className={`${chip} text-amber-600`}>
            <Ring value={g.today_xp} max={g.daily_goal} size={30} stroke={4}>
              <Zap className="size-3.5" fill="currentColor" aria-hidden />
            </Ring>
            {boost ? <span className="rounded-md bg-xp px-1 text-xs text-amber-950">2×</span> : null}
          </span>
        }
      >
        <div className="game rounded-3xl border-2 border-stone-200 bg-white p-5 shadow-[var(--shadow-lift)]">
          <div className="flex items-center gap-4">
            <Ring value={g.today_xp} max={g.daily_goal} size={64} stroke={7}>
              <Zap className="size-6 text-xp" fill="currentColor" aria-hidden />
            </Ring>
            <div>
              <p className="text-2xl font-black">
                {g.today_xp}
                <span className="text-stone-400">/{g.daily_goal} XP</span>
              </p>
              {boost ? <p className="text-sm font-bold text-amber-600">2× XP · {boost} min</p> : null}
            </div>
          </div>
          <Link href="/profile#goal" className={`${btn.white} mt-4 w-full`}>
            Change goal
          </Link>
        </div>
      </Pop>

      <Link href="/leagues" className={`${chip} narrow:hidden ${tier.text}`} aria-label={`${tier.name} league`}>
        <span className={`size-5 rounded-md bg-gradient-to-br ${tier.color}`} aria-hidden />
        <span className="hidden sm:inline">{g.week_xp}</span>
      </Link>
    </div>
  );
}
