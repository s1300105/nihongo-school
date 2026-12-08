import { BookOpen, Bot, Check, Flame, Layers, type LucideIcon, Route, Sparkles, Trophy, Video } from "lucide-react";
import Link from "next/link";
import { Meter, Tip } from "@/components/chart";
import { Card, Empty, PageHeader } from "@/components/ui";
import { activityWeeks, level, streak } from "@/lib/activity";
import { requireSession } from "@/lib/auth";
import { STEP_KEYS, STEP_LABEL, type StepKey } from "@/lib/path";
import { rankName, readiness } from "@/lib/rank";
import { loadPath } from "@/lib/server/path";
import { loadRankProgress } from "@/lib/server/rank";
import { loadThisWeek } from "@/lib/student";

/** weekly_reports.content as the worker writes it (report.weekly): the AI's text plus the week's facts. */
type Report = { text: { headline_en: string; next_goal_en: string } };

const WEEKS = 12;
const HEAT = ["bg-stone-100", "bg-emerald-200", "bg-emerald-400", "bg-emerald-500", "bg-emerald-700"] as const;
const STEP_ICON: Record<StepKey, LucideIcon> = { prep: BookOpen, practice: Bot, lesson: Video, review: Layers };
const fmt = (day: string, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });

export default async function ProgressPage() {
  const s = await requireSession();
  const w = await loadThisWeek(s);
  const since = new Date(Date.parse(`${w.week}T00:00:00Z`) - (7 * (WEEKS - 1) + 1) * 86_400_000).toISOString();
  const [{ data: items }, { data: patterns }, { data: mistakes }, { data: reports }, { data: reviews }, rank] = await Promise.all([
    s.supabase.from("student_items").select("status"),
    s.supabase.from("mistake_patterns").select("label, occurrences").order("occurrences", { ascending: false }).limit(5),
    s.supabase.from("mistakes").select("said, correct, note_en").order("created_at", { ascending: false }).limit(3),
    s.supabase.from("weekly_reports").select("content, teacher_comment").order("week_start", { ascending: false }).limit(1),
    s.supabase.from("card_reviews").select("reviewed_at, cards!inner(student_id)").eq("cards.student_id", s.userId).gte("reviewed_at", since).limit(5000),
    loadRankProgress(s),
  ]);
  const units = w.student?.level ? await loadPath(s, { rank: w.student.level, tz: w.tz, currentWeek: w.week, since: rank?.since ?? null }) : [];

  const acquired = (items ?? []).filter((i) => i.status === "acquired").length;
  const learning = (items ?? []).filter((i) => i.status === "learning").length;
  const lessons = units.flatMap((u) => u.items);
  const lessonsDone = lessons.filter((x) => x.status === "done").length;

  const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: w.tz }).format(new Date(iso));
  const today = dayOf(new Date().toISOString());
  const counts = new Map<string, number>();
  for (const r of reviews ?? []) {
    const d = dayOf(r.reviewed_at);
    counts.set(d, (counts.get(d) ?? 0) + 1);
  }
  const grid = activityWeeks(counts, today, w.week, WEEKS);
  const days = streak(counts, today);
  const activeDays = grid.flat().filter((d) => d.count > 0).length;
  const lastWeek = grid.flat().filter((d) => !d.future).slice(-7);

  // The last eight weekly sets the student has had, oldest first.
  const recent = lessons
    .filter((x) => x.set && x.week && x.week <= w.week)
    .sort((a, b) => a.week!.localeCompare(b.week!))
    .slice(-8);
  const maxPattern = Math.max(1, ...(patterns ?? []).map((p) => p.occurrences));
  const report = reports?.[0];
  const text = (report?.content as Report | undefined)?.text;
  const ready = rank ? readiness(rank) : 0;

  return (
    <>
      <PageHeader title="Progress" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile icon={Sparkles} label="Learned" value={acquired} sub={`${learning} learning`}>
          <Meter value={acquired} max={acquired + learning} label={`${acquired} learned of ${acquired + learning}`} />
        </Tile>
        <Tile icon={Route} label="Lessons" value={lessonsDone} sub={`of ${lessons.length}`}>
          <Meter value={lessonsDone} max={lessons.length} label={`${lessonsDone} of ${lessons.length} lessons done`} />
        </Tile>
        <Tile icon={Flame} label="Review streak" value={days} sub={days === 1 ? "day" : "days"}>
          <ol className="flex gap-1" aria-label="Reviews in the last 7 days">
            {lastWeek.map((d) => (
              <li key={d.day} className={`h-2 flex-1 rounded-full ${d.count ? "bg-emerald-500" : "bg-emerald-100"}`} aria-label={`${d.day}: ${d.count}`} />
            ))}
          </ol>
        </Tile>
        {rank?.next_rank ? (
          <Tile icon={Trophy} label={`To ${rankName(rank.next_rank)} test`} value={`${ready}%`} href="/roadmap">
            <Meter value={ready} max={100} tone="brand" label={`${ready}% of the way to the final test`} />
          </Tile>
        ) : (
          <Tile icon={Trophy} label="Rank" value={rankName(rank?.rank)} href="/roadmap">
            <Meter value={1} max={1} tone="brand" label="Top rank" />
          </Tile>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Reviews" action={<span className="text-sm text-stone-500">{activeDays} days in {WEEKS} weeks</span>}>
        <div className="overflow-x-auto pt-8 pb-1 lg:overflow-visible lg:pt-0">
          <div className="inline-grid grid-flow-col gap-1" style={{ gridTemplateRows: "auto repeat(7, minmax(0, 1fr))" }}>
            <span />
            {["Mon", "", "Wed", "", "Fri", "", "Sun"].map((d, i) => (
              <span key={i} className="pr-1.5 text-[10px] leading-5 text-stone-400 sm:leading-6">
                {d}
              </span>
            ))}
            {grid.map((week, i) => (
              <WeekColumn key={week[0].day} week={week} showMonth={i === 0 || week[0].day.slice(5, 7) !== grid[i - 1][0].day.slice(5, 7)} />
            ))}
          </div>
        </div>
        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-stone-500" aria-hidden>
          Less
          {HEAT.map((c) => (
            <span key={c} className={`size-3 rounded-[3px] ${c}`} />
          ))}
          More
        </div>
      </Card>

        <Card title="Weekly sets" action={<Link href="/roadmap" className="link text-sm">Roadmap</Link>}>
          {recent.length ? (
            <div className="overflow-x-auto pt-8 lg:overflow-visible lg:pt-0">
              <table className="w-full border-separate border-spacing-1.5 text-xs">
                <thead>
                  <tr>
                    <th className="sr-only">Step</th>
                    {recent.map((x) => (
                      <th key={x.key} scope="col" className={`font-medium whitespace-nowrap ${x.status === "current" ? "text-brand-strong" : "text-stone-500"}`}>
                        {fmt(x.week!)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {STEP_KEYS.map((k) => {
                    const Icon = STEP_ICON[k];
                    return (
                      <tr key={k}>
                        <th scope="row" className="pr-1 text-left font-normal whitespace-nowrap text-stone-500">
                          <span className="inline-flex items-center gap-1.5">
                            <Icon className="size-3.5" aria-hidden /> {STEP_LABEL[k]}
                          </span>
                        </th>
                        {recent.map((x) => (
                          <td key={x.key} className="p-0">
                            <Tip label={`${x.set!.title} · ${STEP_LABEL[k]}: ${x.steps[k] ? "done" : "not yet"}`} className="flex w-full">
                              <span
                                className={`flex h-6 w-full min-w-6 items-center justify-center rounded-md ${
                                  x.steps[k] ? "bg-emerald-500 text-white" : x.status === "current" ? "bg-brand-soft ring-1 ring-brand/30 ring-inset" : "bg-stone-100"
                                }`}
                              >
                                {x.steps[k] ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : null}
                              </span>
                            </Tip>
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                  <tr>
                    <th scope="row" className="sr-only">
                      Steps done
                    </th>
                    {recent.map((x) => (
                      <td key={x.key} className="pt-1 text-center font-semibold tabular-nums text-stone-700">
                        {x.doneCount}/4
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>Your first set appears here once it is out.</Empty>
          )}
        </Card>

      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Patterns to watch">
          {(patterns ?? []).length ? (
            <ul className="space-y-3">
              {(patterns ?? []).map((p) => (
                <li key={p.label} className="grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-3">
                  <span className="jp truncate text-sm leading-6 text-stone-800" title={p.label}>
                    {p.label}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 rounded-r-[4px] bg-amber-400" style={{ width: `${Math.max(6, (p.occurrences / maxPattern) * 85)}%` }} />
                    <span className="text-xs font-semibold tabular-nums text-stone-700">×{p.occurrences}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No repeated mistakes yet.</Empty>
          )}
        </Card>
        <Card title="Recent corrections">
          {(mistakes ?? []).length ? (
            <ul className="jp divide-y divide-stone-100 text-sm">
              {(mistakes ?? []).map((m, i) => (
                <li key={i} className="flex flex-wrap items-center gap-x-2 py-1.5" title={m.note_en ?? undefined}>
                  <span className="text-rose-700 line-through decoration-rose-300">{m.said}</span>
                  <span className="text-stone-400" aria-label="corrected to">
                    →
                  </span>
                  <span className="font-medium text-emerald-800">{m.correct}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Nothing yet.</Empty>
          )}
        </Card>
        <Card title="This week">
          {text ? (
            <div className="space-y-3">
              <p className="font-medium text-stone-900">{text.headline_en}</p>
              <p className="flex items-start gap-2 text-sm text-stone-600">
                <Trophy className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden /> {text.next_goal_en}
              </p>
              {report?.teacher_comment ? <blockquote className="border-l-2 border-brand pl-3 text-sm text-stone-600">{report.teacher_comment}</blockquote> : null}
            </div>
          ) : (
            <Empty>Your first weekly report arrives on Sunday evening.</Empty>
          )}
        </Card>
      </div>
    </>
  );
}

function Tile({
  icon: Icon,
  label,
  value,
  sub,
  href,
  children,
}: {
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
  sub?: string;
  href?: string;
  children: React.ReactNode;
}) {
  const inner = (
    <>
      <div className="flex items-center gap-2 text-sm text-stone-500">
        <Icon className="size-4" aria-hidden /> {label}
      </div>
      <p className="mt-2 text-3xl font-bold tracking-tight text-stone-900">
        {value} {sub ? <span className="text-sm font-medium tracking-normal text-stone-400">{sub}</span> : null}
      </p>
      <div className="mt-3">{children}</div>
    </>
  );
  const cls = "block rounded-[var(--radius-card)] border border-stone-200/80 bg-white p-4 shadow-[var(--shadow-card)] sm:p-5";
  return href ? (
    <Link href={href} className={`${cls} transition hover:border-stone-300 hover:shadow-[var(--shadow-lift)]`}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

function WeekColumn({ week, showMonth }: { week: { day: string; count: number; future: boolean }[]; showMonth: boolean }) {
  return (
    <>
      <span className="h-4 text-[10px] whitespace-nowrap text-stone-400">{showMonth ? fmt(week[0].day, { month: "short" }) : ""}</span>
      {week.map((d) => (
        <Tip key={d.day} label={`${fmt(d.day, { weekday: "short", day: "numeric", month: "short" })}: ${d.future ? "—" : `${d.count} cards`}`}>
          <span className={`block size-5 rounded-[4px] sm:size-6 ${d.future ? "border border-dashed border-stone-200" : HEAT[level(d.count)]}`} />
        </Tip>
      ))}
    </>
  );
}
