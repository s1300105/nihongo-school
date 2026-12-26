import { BookOpen, ChevronRight, Flame, Settings, Users } from "lucide-react";
import Link from "next/link";
import { RankTile } from "@/components/game/rank";
import { Cucumber, Tile } from "@/components/game/ui";
import { WeekDays } from "@/components/game/week-days";
import { requireSession } from "@/lib/auth";
import { loadGame } from "@/lib/server/game";
import { must } from "@/lib/server/rows";

/** The student's profile: their numbers and the week. Settings are one tap away. */
export default async function Profile() {
  const s = await requireSession();
  const [{ g, week }, { data: profile }, { data: student }, { count: lessons }] = await Promise.all([
    loadGame(s),
    s.supabase.from("profiles").select("display_name, created_at").eq("id", s.userId).single(),
    s.supabase.from("students").select("level").eq("id", s.userId).single(),
    must(s.supabase.from("place_runs").select("id", { count: "exact", head: true }).eq("student_id", s.userId).not("finished_at", "is", null)),
  ]);
  const name = profile?.display_name || "Learner";
  const stats = [
    { icon: <Flame className="size-7 text-flame" fill="currentColor" aria-hidden />, value: g.streak, label: "Day streak" },
    { icon: <Cucumber className="size-7" />, value: g.coins, label: "Cucumbers" },
    { icon: <BookOpen className="size-7 text-kappa" aria-hidden />, value: lessons ?? 0, label: "Lessons" },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* (the text keeps a least width in rem: with larger letters what follows it takes a line of its own) */}
      <div className="flex flex-wrap items-center gap-4 narrow:gap-2.5">
        <span className="flex size-20 shrink-0 narrow:size-14 items-center justify-center rounded-full bg-kappa text-3xl font-black text-white shadow-[0_5px_0_var(--color-kappa-strong)]">{name.slice(0, 1)}</span>
        <div className="min-w-[6.5rem] flex-1 narrow:min-w-0">
          <h1 className="text-2xl leading-tight break-words narrow:text-lg font-black">{name}</h1>
          <p className="font-bold text-stone-400">Joined {profile ? new Date(profile.created_at).toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : ""}</p>
        </div>
        {student?.level ? <RankTile rank={student.level} /> : null}
        <Link href="/account" aria-label="Settings" className="rounded-2xl border-2 border-stone-200 p-2.5 text-stone-500 hover:bg-stone-50">
          <Settings className="size-6" aria-hidden />
        </Link>
      </div>

      <ul className="grid grid-cols-3 gap-3 narrow:gap-2">
        {stats.map((x) => (
          <li key={x.label}>
            <Tile className="flex h-full flex-col items-center gap-1 px-2 py-4 text-center">
              {x.icon}
              <p className="text-xl font-black">{x.value}</p>
              <p className="max-w-full text-xs font-bold break-words text-stone-400 sm:text-sm">{x.label}</p>
            </Tile>
          </li>
        ))}
      </ul>

      <Link href="/profile/friends" className="flex items-center gap-3 rounded-3xl border-2 border-stone-200 bg-white p-4 transition hover:bg-stone-50">
        <Users className="size-7 text-kappa" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-black">Friends</p>
          <p className="text-sm font-bold text-stone-400">The yokai of your journey, and their tales</p>
        </div>
        <ChevronRight className="size-5 text-stone-400" aria-hidden />
      </Link>

      <Tile>
        <h2 className="mb-4 font-black">Last 7 days</h2>
        <WeekDays week={week} />
      </Tile>
    </div>
  );
}
