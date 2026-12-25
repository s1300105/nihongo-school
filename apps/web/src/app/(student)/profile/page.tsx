import { BookOpen, ChevronRight, DoorOpen, Flame, Layers, Map, MessagesSquare, Settings, Target, Trophy, Users, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { RankTile } from "@/components/game/rank";
import { Bar, Tile } from "@/components/game/ui";
import { requireSession } from "@/lib/auth";
import { type Achievement, DAILY_GOALS, describe, nextLevel, tierOf } from "@/lib/game";
import { loadGame } from "@/lib/server/game";
import { must } from "@/lib/server/rows";
import { setDailyGoal } from "./actions";

const ICONS: Record<string, LucideIcon> = { flame: Flame, zap: Zap, map: Map, target: Target, messages: MessagesSquare, layers: Layers, trophy: Trophy, gate: DoorOpen };
const ACH_COLORS = ["bg-flame", "bg-xp", "bg-kappa", "bg-rose-500", "bg-violet-500", "bg-sky", "bg-amber-500"];

/** The student's profile: stats, the week, the daily goal and achievements. Settings are one tap away. */
export default async function Profile() {
  const s = await requireSession();
  const [{ g, week }, { data: profile }, { data: student }, { data: ach }, { count: lessons }] = await Promise.all([
    loadGame(s),
    s.supabase.from("profiles").select("display_name, created_at").eq("id", s.userId).single(),
    s.supabase.from("students").select("level").eq("id", s.userId).single(),
    s.supabase.rpc("my_achievements"),
    must(s.supabase.from("place_runs").select("id", { count: "exact", head: true }).eq("student_id", s.userId).not("finished_at", "is", null)),
  ]);
  const name = profile?.display_name || "Learner";
  const tier = tierOf(g.league_tier);
  const max = Math.max(g.daily_goal, ...week.map((d) => d.xp));
  const achievements = (ach ?? []) as Achievement[];
  const stats = [
    { icon: Flame, color: "text-flame", value: g.streak, label: "Day streak" },
    { icon: Zap, color: "text-xp", value: g.total_xp, label: "Total XP" },
    { icon: BookOpen, color: "text-kappa", value: lessons ?? 0, label: "Lessons" },
    { icon: Trophy, color: tier.text, value: tier.name, label: "League" },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* (the text keeps a least width in rem here, in the shop and in the leagues: with larger letters what follows it takes a line of its own) */}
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

      <ul className="grid grid-cols-2 gap-3">
        {stats.map((x) => (
          <li key={x.label}>
            <Tile className="flex h-full flex-wrap items-center gap-x-3 p-4">
              <x.icon className={`size-7 shrink-0 ${x.color}`} fill={x.icon === Flame || x.icon === Zap ? "currentColor" : "none"} aria-hidden />
              <div>
                <p className="text-xl font-black">{x.value}</p>
                <p className="text-sm font-bold text-stone-400">{x.label}</p>
              </div>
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
        <ol className="flex h-36 items-end gap-2" aria-label="XP each day">
          {week.map((d) => (
            <li key={d.day} className="flex flex-1 flex-col items-center gap-1.5">
              <span className="text-xs font-bold text-stone-400">{d.xp || ""}</span>
              <span className="w-full rounded-lg bg-stone-100" style={{ height: 96 }}>
                <span className={`block w-full rounded-lg ${d.xp >= g.daily_goal ? "bg-xp" : "bg-amber-200"}`} style={{ height: `${(d.xp / max) * 96}px`, marginTop: `${96 - (d.xp / max) * 96}px` }} />
              </span>
              <span className="text-xs font-extrabold text-stone-500">{d.label}</span>
            </li>
          ))}
        </ol>
      </Tile>

      <Tile>
        <h2 id="goal" className="mb-3 scroll-mt-24 font-black">
          Daily goal
        </h2>
        <form action={setDailyGoal} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DAILY_GOALS.map((o) => (
            <button
              key={o.xp}
              name="xp"
              value={o.xp}
              aria-pressed={o.xp === g.daily_goal}
              className={`rounded-2xl border-2 px-3 py-3 text-center transition ${o.xp === g.daily_goal ? "border-sky bg-sky-50 text-sky-700 shadow-[0_3px_0_#9fb1c9]" : "border-stone-200 shadow-[0_3px_0_#e2d5b8] hover:bg-stone-50"}`}
            >
              <span className="block font-black">{o.label}</span>
              <span className="block text-sm font-bold opacity-70">{o.xp} XP a day</span>
            </button>
          ))}
        </form>
      </Tile>

      <Tile className="p-0">
        <h2 className="px-5 pt-5 font-black">Achievements</h2>
        <ul className="divide-y-2 divide-stone-100">
          {achievements.map((a, i) => {
            const Icon = ICONS[a.icon] ?? Trophy;
            const n = nextLevel(a);
            return (
              <li key={a.key} className="flex items-center gap-4 px-5 py-4">
                <span className={`relative flex size-16 shrink-0 items-center justify-center rounded-2xl ${a.level ? ACH_COLORS[i % ACH_COLORS.length] : "bg-stone-200"} text-white`}>
                  <Icon className="size-8" aria-hidden />
                  <span className="absolute -bottom-2 rounded-lg bg-white px-1.5 text-xs font-black text-stone-700 ring-2 ring-stone-200">Lv {a.level}</span>
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-black">{a.title}</p>
                    <p className="text-sm font-bold text-stone-400">{n.done ? "Complete" : `${Math.min(a.value, n.target)}/${n.target}`}</p>
                  </div>
                  <Bar value={n.done ? 1 : a.value} max={n.done ? 1 : n.target} color="bg-xp" className="mt-1.5 h-3" />
                  <p className="mt-1 text-sm font-bold text-stone-500">{describe(a)}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </Tile>
    </div>
  );
}
