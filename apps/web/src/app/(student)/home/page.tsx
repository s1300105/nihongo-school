import { ArrowRight, BookOpen, Bot, CalendarClock, Check, Layers, type LucideIcon, Video } from "lucide-react";
import Link from "next/link";
import { Card, Empty, PageHeader } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { limits } from "@/lib/env";
import { rankName } from "@/lib/rank";
import { loadRankProgress } from "@/lib/server/rank";
import { currentLesson } from "@/lib/path";
import { loadPath } from "@/lib/server/path";
import { loadThisWeek } from "@/lib/student";
import { formatDateTime } from "@/lib/week";
import { RankChip } from "../roadmap/rank-view";
import { UnitStrip } from "../roadmap/path-view";
import { rateLesson } from "./actions";
import { StarRating } from "./star-rating";
import { StartPractice } from "./start-practice";

type StepState = "done" | "next" | "later";

export default async function Home() {
  const s = await requireSession();
  const w = await loadThisWeek(s);
  if (!w.student) {
    return (
      <Card title="Welcome">
        <p className="text-sm text-stone-600">Your staff account has no student profile. Open the staff area from the menu.</p>
      </Card>
    );
  }
  if (!w.student.level) {
    return (
      <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-brand to-orange-500 p-8 text-white shadow-[var(--shadow-lift)] sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-wider text-white/80">Welcome</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Let&apos;s find your level</h1>
        <p className="mt-2 max-w-md text-white/85">A 5-minute check so every weekly set fits you: not too easy, not too hard.</p>
        <Link
          href="/placement"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-brand-strong shadow-sm hover:bg-brand-soft"
        >
          Take the level check <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    );
  }

  const set = w.set;
  let prepDone = false;
  let practiceSessions: { id: string; status: string }[] = [];
  if (set) {
    const [{ data: prep }, { data: sessions }] = await Promise.all([
      s.supabase.from("prep_progress").select("completed_at").eq("student_id", s.userId).eq("set_id", set.id).maybeSingle(),
      s.supabase.from("practice_sessions").select("id, status").eq("student_id", s.userId).eq("set_id", set.id),
    ]);
    prepDone = !!prep?.completed_at;
    practiceSessions = sessions ?? [];
  }
  const [{ count: dueCards }, rank] = await Promise.all([
    s.supabase.from("cards").select("id", { count: "exact", head: true }).eq("student_id", s.userId).lte("due_at", new Date().toISOString()),
    loadRankProgress(s),
  ]);
  const units = await loadPath(s, { rank: w.student.level, tz: w.tz, currentWeek: w.week, since: rank?.since ?? null });
  const unitNow = units.find((u) => u.state === "current") ?? null;
  const totalLessons = units.reduce((a, u) => a + u.items.length, 0);

  // The last lesson the student attended in the past 3 days and has not rated yet.
  const { data: recent } = await s.supabase
    .from("lesson_attendance")
    .select("lesson_id, lessons(starts_at)")
    .eq("student_id", s.userId)
    .eq("attended", true)
    .limit(5);
  const { data: rated } = await s.supabase.from("lesson_feedback").select("lesson_id").eq("student_id", s.userId);
  const ratedIds = new Set((rated ?? []).map((r) => r.lesson_id));
  const toRate = (recent ?? []).find((r) => {
    const at = (r.lessons as unknown as { starts_at: string } | null)?.starts_at;
    return at && Date.now() - new Date(at).getTime() < 3 * 86_400_000 && !ratedIds.has(r.lesson_id);
  });
  const active = practiceSessions.find((p) => p.status === "active");
  const finished = practiceSessions.filter((p) => p.status !== "active").length;
  const canStart = finished < limits.practiceSessionsPerSet();
  const due = dueCards ?? 0;
  const lesson = w.nextLesson;
  // This week's steps as the roadmap counts them, so both pages agree.
  const thisWeek = currentLesson(units);
  const lessonDone = thisWeek ? thisWeek.steps.lesson : lesson?.status === "approved";
  const lessonSoon = lesson && new Date(lesson.starts_at).getTime() - Date.now() < 30 * 60_000;
  const reviewDone = thisWeek ? thisWeek.steps.review : due === 0;
  const firstName = (w.profile?.display_name || "").split(" ")[0] || "there";
  const doneFlags = [prepDone, finished > 0, lessonDone, reviewDone];
  // The one thing to do next, in the order of the week.
  const nextStep = !set ? null : !prepDone ? 1 : finished === 0 ? 2 : lesson && !lessonDone ? 3 : 4;
  const lessonAt = lesson ? formatDateTime(lesson.starts_at, w.tz) : null;

  return (
    <>
      <PageHeader eyebrow={`Week of ${formatWeek(w.week)}`} title={`Welcome back, ${firstName}`} actions={rank ? <RankChip p={rank} /> : null} />

      {w.student.status === "trial" || w.student.status === "cancelled" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <span>{w.student.status === "trial" ? "You are on a trial." : "Your plan is not active."} Choose a plan to join a group lesson.</span>
          <Link href="/account" className="inline-flex items-center gap-1 font-semibold underline-offset-4 hover:underline">
            Choose a plan <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      ) : null}

      {!set ? (
        <Card>
          <Empty icon={CalendarClock}>This week&apos;s set is not published yet. It comes out on Friday — check back then.</Empty>
        </Card>
      ) : (
        <WeekHero
          step={nextStep ?? 4}
          done={doneFlags}
          setTitle={set.title}
          setCode={set.code}
          activePractice={active?.id ?? null}
          canStart={canStart}
          lessonAt={lessonAt}
          zoom={lesson?.groups?.zoom_url ?? null}
          lessonSoon={!!lessonSoon}
          due={due}
        />
      )}

      {unitNow ? (
        <Card title={`Your ${rankName(w.student.level)} path`} action={<Link href="/roadmap" className="link text-sm">See the path</Link>}>
          <UnitStrip unit={unitNow} total={totalLessons} />
        </Card>
      ) : null}

      {toRate ? (
        <Card title="How was your lesson?">
          <StarRating lessonId={toRate.lesson_id} action={rateLesson} />
        </Card>
      ) : null}
    </>
  );
}

function formatWeek(week: string) {
  return new Date(`${week}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
}

/** A ring that fills as the week's steps get done. */
function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-28 shrink-0" role="img" aria-label={`This week: ${done} of ${total} steps done`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgb(255 255 255 / 0.25)" strokeWidth="10" />
        <circle cx="50" cy="50" r={r} fill="none" stroke="white" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(c * done) / total} ${c}`} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold leading-none">
          {done}
          <span className="text-base font-semibold text-white/70">/{total}</span>
        </span>
        <span className="mt-1 text-[11px] font-medium text-white/80">this week</span>
      </div>
    </div>
  );
}

const STEPS: { title: string; icon: LucideIcon }[] = [
  { title: "Prepare", icon: BookOpen },
  { title: "Practise", icon: Bot },
  { title: "Lesson", icon: Video },
  { title: "Review", icon: Layers },
];

/** The top card: the one thing to do next, with the week's four steps underneath. */
function WeekHero(props: {
  step: number;
  done: boolean[];
  setTitle: string;
  setCode: string;
  activePractice: string | null;
  canStart: boolean;
  lessonAt: string | null;
  zoom: string | null;
  lessonSoon: boolean;
  due: number;
}) {
  const { step, done } = props;
  const heroLink =
    "inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand-strong shadow-sm hover:bg-brand-soft";
  const complete = done.every(Boolean);
  const title = complete
    ? props.due
      ? `Week done · ${props.due} cards to review`
      : "Week done. Well done!"
    : step === 1
      ? "Prepare this week's set"
      : step === 2
        ? "Practise with the AI"
        : step === 3
          ? props.lessonAt
            ? `Lesson · ${props.lessonAt}`
            : "Your lesson"
          : props.due
            ? `Review ${props.due} cards`
            : "All caught up";
  let action: React.ReactNode = null;
  if (step === 1) action = <Link href={`/sets/${props.setCode}/prep`} className={heroLink}><BookOpen className="size-4" aria-hidden /> Start</Link>;
  else if (step === 2)
    action = props.activePractice ? (
      <Link href={`/practice/${props.activePractice}`} className={heroLink}><Bot className="size-4" aria-hidden /> Continue</Link>
    ) : props.canStart ? (
      <StartPractice setCode={props.setCode} label="Start" variant="hero" />
    ) : null;
  else if (step === 3)
    action = props.zoom ? (
      <a href={props.zoom} className={heroLink} target="_blank" rel="noreferrer">
        <Video className="size-4" aria-hidden /> {props.lessonSoon ? "Join now" : "Zoom link"}
      </a>
    ) : null;
  else if (props.due) action = <Link href="/review" className={heroLink}><Layers className="size-4" aria-hidden /> Start review</Link>;

  // Where each step chip leads, and the short word under it.
  const meta = [
    done[0] ? "Done" : "15 min",
    done[1] ? "Done" : "15 min",
    done[2] ? "Done" : (props.lessonAt ?? "Not booked"),
    done[3] ? "Done" : props.due ? `${props.due} due` : "Daily",
  ];
  const href = [`/sets/${props.setCode}/prep`, props.activePractice ? `/practice/${props.activePractice}` : null, null, "/review"];

  return (
    <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-brand via-[#e8590c] to-orange-400 text-white shadow-[var(--shadow-lift)]">
      <div className="flex items-center justify-between gap-6 p-6 sm:p-8">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/80">{complete ? "This week" : `Up next · Step ${step} of 4`}</p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
          <p className="mt-1.5 truncate text-sm text-white/80">{props.setTitle}</p>
          {action ? <div className="mt-5">{action}</div> : null}
        </div>
        <div className="hidden sm:block">
          <ProgressRing done={done.filter(Boolean).length} total={4} />
        </div>
      </div>
      <ol className="grid grid-cols-4 border-t border-white/20 bg-black/5">
        {STEPS.map((st, i) => {
          const Icon = done[i] ? Check : st.icon;
          const isNext = !complete && step === i + 1 && !done[i];
          const inner = (
            <>
              <span className={`flex size-8 items-center justify-center rounded-full ${done[i] ? "bg-white text-emerald-600" : isNext ? "bg-white text-brand-strong" : "bg-white/20 text-white"}`}>
                <Icon className="size-4" strokeWidth={done[i] ? 3 : 2} aria-hidden />
              </span>
              <span className="mt-1.5 text-xs font-semibold sm:text-sm">{st.title}</span>
              <span className="truncate text-[11px] text-white/75">{meta[i]}</span>
            </>
          );
          const cls = `flex min-w-0 flex-col items-center px-1 py-3 text-center ${i ? "border-l border-white/15" : ""} ${isNext ? "bg-white/10" : ""}`;
          return (
            <li key={st.title} className="min-w-0">
              {href[i] ? (
                <Link href={href[i]!} className={`${cls} hover:bg-white/10`}>
                  {inner}
                </Link>
              ) : (
                <div className={cls}>{inner}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
