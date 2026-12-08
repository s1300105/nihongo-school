import { ArrowRight, BookOpen, Bot, CalendarClock, Check, Layers, type LucideIcon, Video } from "lucide-react";
import Link from "next/link";
import { Badge, Card, Empty, IconChip, PageHeader } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { limits } from "@/lib/env";
import { rankName, requirements } from "@/lib/rank";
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
  let intro: string | null = null;
  if (set) {
    const [{ data: prep }, { data: sessions }, { data: content }] = await Promise.all([
      s.supabase.from("prep_progress").select("completed_at").eq("student_id", s.userId).eq("set_id", set.id).maybeSingle(),
      s.supabase.from("practice_sessions").select("id, status").eq("student_id", s.userId).eq("set_id", set.id),
      s.supabase.from("set_contents").select("intro_en").eq("set_id", set.id).maybeSingle(),
    ]);
    prepDone = !!prep?.completed_at;
    practiceSessions = sessions ?? [];
    intro = content?.intro_en ?? null;
  }
  const { count: dueCards } = await s.supabase
    .from("cards")
    .select("id", { count: "exact", head: true })
    .eq("student_id", s.userId)
    .lte("due_at", new Date().toISOString());
  // Days this week (Mon–Sun, in the student's time zone) with at least one card reviewed.
  const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: w.tz }).format(new Date(iso));
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${w.week}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
  const [{ data: reviews }, { data: items }, rank] = await Promise.all([
    s.supabase
      .from("card_reviews")
      .select("reviewed_at, cards!inner(student_id)")
      .eq("cards.student_id", s.userId)
      // A day early, so the start of Monday in any time zone is covered; days are bucketed by dayOf below.
      .gte("reviewed_at", new Date(Date.parse(`${w.week}T00:00:00Z`) - 86_400_000).toISOString())
      .limit(2000),
    s.supabase.from("student_items").select("status").eq("student_id", s.userId),
    loadRankProgress(s),
  ]);
  const units = await loadPath(s, { rank: w.student.level, tz: w.tz, currentWeek: w.week, since: rank?.since ?? null });
  const unitNow = units.find((u) => u.state === "current") ?? null;
  const totalLessons = units.reduce((a, u) => a + u.items.length, 0);
  const rankReqs = rank ? requirements(rank) : [];
  const reviewedDays = new Set((reviews ?? []).map((r) => dayOf(r.reviewed_at)));
  const reviewWeek = weekDays.map((d) => reviewedDays.has(d));
  const todayIndex = weekDays.indexOf(dayOf(new Date().toISOString()));
  const acquired = (items ?? []).filter((i) => i.status === "acquired").length;
  const learning = (items ?? []).filter((i) => i.status === "learning").length;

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
  const maxSessions = limits.practiceSessionsPerSet();
  const canStart = finished < maxSessions;
  const due = dueCards ?? 0;
  const lesson = w.nextLesson;
  // This week's steps as the roadmap counts them, so both pages agree.
  const thisWeek = currentLesson(units);
  const lessonDone = thisWeek ? thisWeek.steps.lesson : lesson?.status === "approved";
  const lessonSoon = lesson && new Date(lesson.starts_at).getTime() - Date.now() < 30 * 60_000;
  const firstName = (w.profile?.display_name || "").split(" ")[0] || "there";

  const reviewDone = thisWeek ? thisWeek.steps.review : reviewWeek.some(Boolean) && due === 0;
  const doneFlags = [prepDone, finished > 0, lessonDone, reviewDone];
  const doneCount = doneFlags.filter(Boolean).length;
  // The one thing to do next, in the order of the week.
  const nextStep = !set ? null : !prepDone ? 1 : finished === 0 ? 2 : lesson && !lessonDone ? 3 : 4;
  const state = (n: number, done: boolean): StepState => (done ? "done" : n === nextStep ? "next" : "later");
  const states = doneFlags.map((d, i) => state(i + 1, d));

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
        <>
          <UpNext
            step={nextStep ?? 4}
            setTitle={set.title}
            setCode={set.code}
            intro={intro}
            activePractice={active?.id ?? null}
            canStart={canStart}
            lessonAt={lesson ? formatDateTime(lesson.starts_at, w.tz) : null}
            zoom={lesson?.groups?.zoom_url ?? null}
            lessonSoon={!!lessonSoon}
            due={due}
            doneCount={doneCount}
          />

          <section aria-labelledby="journey">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 id="journey" className="text-base font-semibold tracking-tight">
                Your week
              </h2>
              <span className="text-sm text-stone-500">
                <span className="font-semibold text-stone-900">{doneCount}</span> of 4 steps done
              </span>
            </div>
            <WeekBar states={states} />
            <ol className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <JourneyStep n={1} icon={BookOpen} title="Prepare" meta="15 min" state={state(1, prepDone)}>
                <StepLink href={`/sets/${set.code}/prep`}>{prepDone ? "Open again" : "Start"}</StepLink>
              </JourneyStep>
              <JourneyStep n={2} icon={Bot} title="Practise with AI" meta={`15–20 min · ${finished} of ${maxSessions} sessions`} state={state(2, finished > 0)}>
                {active ? (
                  <StepLink href={`/practice/${active.id}`}>Continue</StepLink>
                ) : canStart ? (
                  <StartPractice setCode={set.code} label={finished > 0 ? "Practise again" : "Start"} />
                ) : (
                  <span className="text-sm text-stone-500">Done for this week</span>
                )}
              </JourneyStep>
              <JourneyStep n={3} icon={Video} title="Lesson" meta="50 min, small group" state={state(3, lessonDone)}>
                {lesson ? (
                  <span className="text-sm text-stone-700">{formatDateTime(lesson.starts_at, w.tz)}</span>
                ) : (
                  <span className="text-sm text-stone-500">No group yet</span>
                )}
              </JourneyStep>
              <JourneyStep n={4} icon={Layers} title="Review" meta={`5–10 min a day · ${reviewWeek.filter(Boolean).length} of 7 days`} state={state(4, reviewDone)}>
                <StepLink href="/review">{due ? `${due} cards due` : "Open"}</StepLink>
              </JourneyStep>
            </ol>
          </section>
        </>
      )}

      {unitNow ? (
        <Card
          title={`Your ${rankName(w.student.level)} path`}
          description={
            rank?.next_rank
              ? `Final test to ${rankName(rank.next_rank)}: ${rankReqs.filter((r) => r.met).length} of ${rankReqs.length} requirements met`
              : "One lesson a week, unit by unit."
          }
          action={<Link href="/roadmap" className="link text-sm">See the path</Link>}
        >
          <UnitStrip unit={unitNow} total={totalLessons} />
        </Card>
      ) : null}

      <Card title="Your progress" action={<Link href="/progress" className="link text-sm">See all</Link>}>
        <div className="grid gap-6 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-stone-100">
          <div className="sm:pr-6">
            <p className="text-sm text-stone-500">Review this week</p>
            <p className="mt-1 text-2xl font-bold tracking-tight">
              {reviewWeek.filter(Boolean).length}
              <span className="text-base font-medium text-stone-400"> / 7 days</span>
            </p>
            <ReviewDots days={reviewWeek} today={todayIndex} />
          </div>
          <div className="sm:px-6">
            <p className="text-sm text-stone-500">Expressions you can use</p>
            <p className="mt-1 text-2xl font-bold tracking-tight">
              {acquired}
              <span className="text-base font-medium text-stone-400"> · {learning} still learning</span>
            </p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-100" role="img" aria-label={`${acquired} learned, ${learning} still learning`}>
              <div className="h-full rounded-full bg-emerald-500" style={{ width: `${acquired + learning ? Math.round((acquired / (acquired + learning)) * 100) : 0}%` }} />
            </div>
            <p className="mt-2 text-xs text-stone-500">Learned = used correctly and remembered for 3+ weeks</p>
          </div>
          <div className="sm:pl-6">
            <p className="text-sm text-stone-500">Cards due today</p>
            <p className="mt-1 text-2xl font-bold tracking-tight">{due}</p>
            <Link href="/review" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand underline-offset-4 hover:underline">
              {due ? "Review now" : "All caught up"} <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </div>
      </Card>

      {toRate ? (
        <Card title="How was your lesson?" description="Tap a star. A short comment helps us make the next one better.">
          <StarRating lessonId={toRate.lesson_id} action={rateLesson} />
        </Card>
      ) : null}
    </>
  );
}

function formatWeek(week: string) {
  return new Date(`${week}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
}

/** The week as four segments: green when done, vermilion for the step up next. */
function WeekBar({ states }: { states: StepState[] }) {
  const done = states.filter((x) => x === "done").length;
  return (
    <div className="mb-4 flex gap-1.5" role="img" aria-label={`${done} of 4 steps done`}>
      {states.map((st, i) => (
        <span
          key={i}
          className={`h-2 flex-1 rounded-full ${st === "done" ? "bg-emerald-500" : st === "next" ? "bg-brand/70" : "bg-stone-200"}`}
        />
      ))}
    </div>
  );
}

const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

/** One dot per day of the week: filled when the student reviewed that day. */
function ReviewDots({ days, today }: { days: boolean[]; today: number }) {
  return (
    <ol className="mt-3 flex gap-1.5" aria-label="Days reviewed this week">
      {days.map((on, i) => (
        <li key={i} className="flex flex-col items-center gap-1">
          <span
            className={`flex size-7 items-center justify-center rounded-full text-[11px] font-semibold ${
              on ? "bg-emerald-500 text-white" : i === today ? "bg-white text-brand ring-2 ring-brand" : i < today ? "bg-stone-100 text-stone-400" : "bg-stone-50 text-stone-300 ring-1 ring-stone-200"
            }`}
            aria-label={`${["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][i]}: ${on ? "reviewed" : "not reviewed"}`}
          >
            {on ? <Check className="size-3.5" aria-hidden /> : DAY_LETTERS[i]}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** A ring that fills as the week's steps get done. */
function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const pct = Math.round((done / total) * 100);
  return (
    <div className="relative size-32 shrink-0" role="img" aria-label={`This week: ${done} of ${total} steps done`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgb(255 255 255 / 0.25)" strokeWidth="10" />
        <circle cx="50" cy="50" r={r} fill="none" stroke="white" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(c * done) / total} ${c}`} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold leading-none">{pct}%</span>
        <span className="mt-1 text-[11px] font-medium text-white/80">this week</span>
      </div>
    </div>
  );
}

function StepLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-sm font-semibold text-brand underline-offset-4 hover:underline">
      {children} <ArrowRight className="size-3.5" aria-hidden />
    </Link>
  );
}

function JourneyStep({
  n,
  icon,
  title,
  meta,
  state,
  children,
}: {
  n: number;
  icon: LucideIcon;
  title: string;
  meta: string;
  state: StepState;
  children: React.ReactNode;
}) {
  const ring = state === "next" ? "border-brand/40 ring-4 ring-brand/10" : "border-stone-200/80";
  return (
    <li className={`relative flex flex-col rounded-[var(--radius-card)] border bg-white p-3.5 shadow-[var(--shadow-card)] sm:p-4 ${ring}`}>
      <div className="flex items-center justify-between">
        <IconChip icon={state === "done" ? Check : icon} tone={state === "done" ? "green" : state === "next" ? "brand" : "stone"} />
        {state === "done" ? <Badge tone="green">Done</Badge> : state === "next" ? <Badge tone="brand">Next</Badge> : <span className="text-xs text-stone-400">Step {n}</span>}
      </div>
      <div className="mt-3 font-semibold text-stone-900">{title}</div>
      <div className="text-xs text-stone-500">{meta}</div>
      <div className="mt-3 border-t border-stone-100 pt-3">{children}</div>
    </li>
  );
}

/** The highlighted card at the top: the next thing to do this week, with one button. */
function UpNext(props: {
  step: number;
  setTitle: string;
  setCode: string;
  intro: string | null;
  activePractice: string | null;
  canStart: boolean;
  lessonAt: string | null;
  zoom: string | null;
  lessonSoon: boolean;
  due: number;
  doneCount: number;
}) {
  const { step } = props;
  const heroLink =
    "inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand-strong shadow-sm hover:bg-brand-soft";
  const copy =
    step === 1
      ? { label: "Step 1 · Prepare", title: "Get ready for this week's set", body: "Listen, read and meet the 8 expressions and the grammar point. About 15 minutes." }
      : step === 2
        ? { label: "Step 2 · Practise with AI", title: "Rehearse before your lesson", body: "Quick-fire translation, then a short role-play with the AI. About 15–20 minutes." }
        : step === 3
          ? { label: "Step 3 · Lesson", title: props.lessonAt ? `Your lesson: ${props.lessonAt}` : "Your lesson", body: "Talk with your teacher and a small group, using this week's expressions." }
          : { label: "Step 4 · Review", title: props.due ? `${props.due} cards to review` : "You're all caught up", body: "A few minutes a day keeps this week's expressions — and your own mistakes — fresh." };
  let action: React.ReactNode;
  if (step === 1) action = <Link href={`/sets/${props.setCode}/prep`} className={heroLink}><BookOpen className="size-4" aria-hidden /> Start preparing</Link>;
  else if (step === 2)
    action = props.activePractice ? (
      <Link href={`/practice/${props.activePractice}`} className={heroLink}><Bot className="size-4" aria-hidden /> Continue practice</Link>
    ) : props.canStart ? (
      <StartPractice setCode={props.setCode} label="Start practice" variant="hero" />
    ) : null;
  else if (step === 3)
    action = props.zoom ? (
      <a href={props.zoom} className={heroLink} target="_blank" rel="noreferrer">
        <Video className="size-4" aria-hidden /> {props.lessonSoon ? "Join now on Zoom" : "Zoom link"}
      </a>
    ) : null;
  else action = <Link href="/review" className={heroLink}><Layers className="size-4" aria-hidden /> {props.due ? "Start review" : "Open review"}</Link>;

  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand via-[#e8590c] to-orange-400 p-6 text-white shadow-[var(--shadow-lift)] sm:p-8">
      <div className="relative flex items-center justify-between gap-6">
      <div className="max-w-xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-white/80">Up next · {copy.label}</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{copy.title}</h2>
        <p className="mt-2 text-sm text-white/85">{copy.body}</p>
        <p className="mt-4 text-sm text-white/80">
          This week&apos;s set: <span className="font-semibold text-white">{props.setTitle}</span>
          {props.intro ? <span className="mt-1 line-clamp-2 block text-white/70">{props.intro}</span> : null}
        </p>
        {action ? <div className="mt-6">{action}</div> : null}
      </div>
      <div className="hidden sm:block">
        <ProgressRing done={props.doneCount} total={4} />
        <p className="mt-2 text-center text-xs font-medium text-white/85">{props.doneCount} of 4 steps</p>
      </div>
      </div>
    </section>
  );
}
