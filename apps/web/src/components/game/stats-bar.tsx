import { Flame, Search, Snowflake } from "lucide-react";
import Link from "next/link";
import { Pop } from "@/components/pop";
import type { Game, WeekDay } from "@/lib/game";
import { coins } from "@/lib/mascot";
import { Cucumber } from "./ui";
import { WeekDays } from "./week-days";

const chip = "flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[15px] font-extrabold hover:bg-stone-100";

/** The top of every student page: the streak and the cucumbers; each opens its details. */
export function StatsBar({ g, week }: { g: Game; week: WeekDay[] }) {
  return (
    <div className="game flex items-center gap-1">
      <Link href="/vocabulary" aria-label="Look up a word" className={`${chip} tight:hidden text-stone-500`}>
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
          <WeekDays week={week} className="mt-4" />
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
          <p className="mt-2 text-sm font-bold text-stone-500">From lessons, calls and Kappa&apos;s homework.</p>
        </div>
      </Pop>
    </div>
  );
}
