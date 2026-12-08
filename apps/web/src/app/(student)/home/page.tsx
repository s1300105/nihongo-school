import { ArrowRight, BookOpen, Bot, CalendarClock, Check, Layers, type LucideIcon, Sparkles, Video } from "lucide-react";
import Link from "next/link";
import { Badge, ButtonLink, Card, Empty, IconChip, PageHeader, Stat } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { limits } from "@/lib/env";
import { loadThisWeek } from "@/lib/student";
import { formatDateTime } from "@/lib/week";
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
  const lessonDone = lesson?.status === "approved";
  const lessonSoon = lesson && new Date(lesson.starts_at).getTime() - Date.now() < 30 * 60_000;
  const firstName = (w.profile?.display_name || "").split(" ")[0] || "there";

  // The one thing to do next, in the order of the week.
  const nextStep = !set ? null : !prepDone ? 1 : finished === 0 ? 2 : lesson && !lessonDone ? 3 : 4;
  const state = (n: number, done: boolean): StepState => (done ? "done" : n === nextStep ? "next" : "later");

  return (
    <>
      <PageHeader eyebrow={`Week of ${formatWeek(w.week)}`} title={`Welcome back, ${firstName}`} />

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
          />

          <section aria-labelledby="journey">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 id="journey" className="text-base font-semibold tracking-tight">
                Your week
              </h2>
              <span className="text-sm text-stone-500">
                {[prepDone, finished > 0, lessonDone].filter(Boolean).length} of 4 done
              </span>
            </div>
            <ol className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <JourneyStep n={1} icon={BookOpen} title="Prepare" meta="15 min" state={state(1, prepDone)}>
                <StepLink href={`/sets/${set.code}/prep`}>{prepDone ? "Open again" : "Start"}</StepLink>
              </JourneyStep>
              <JourneyStep n={2} icon={Bot} title="Practise with AI" meta="15–20 min" state={state(2, finished > 0)}>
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
              <JourneyStep n={4} icon={Layers} title="Review" meta="5–10 min a day" state={state(4, false)}>
                <StepLink href="/review">{due ? `${due} cards due` : "Open"}</StepLink>
              </JourneyStep>
            </ol>
          </section>
        </>
      )}

      <div className="hidden gap-3 sm:grid sm:grid-cols-3">
        <Stat label="Cards due today" value={due} icon={Layers} tone={due ? "brand" : "green"} href="/review" hint={due ? "A few minutes clears them" : "All caught up"} />
        <Stat
          label="Next lesson"
          value={<span className="text-lg">{lesson ? formatDateTime(lesson.starts_at, w.tz) : "—"}</span>}
          icon={CalendarClock}
          tone="blue"
          hint={lesson?.groups?.name ?? "We will place you in a group"}
        />
        <Stat label="AI practice this week" value={`${finished} / ${maxSessions}`} icon={Sparkles} tone="stone" hint="Sessions finished" />
      </div>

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
      <span aria-hidden className="jp pointer-events-none absolute -right-4 -bottom-10 select-none text-[11rem] font-bold leading-none text-white/10">
        週
      </span>
      <div className="relative max-w-xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-white/80">Up next · {copy.label}</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{copy.title}</h2>
        <p className="mt-2 text-sm text-white/85">{copy.body}</p>
        <p className="mt-4 text-sm text-white/80">
          This week&apos;s set: <span className="font-semibold text-white">{props.setTitle}</span>
          {props.intro ? <span className="mt-1 line-clamp-2 block text-white/70">{props.intro}</span> : null}
        </p>
        {action ? <div className="mt-6">{action}</div> : null}
      </div>
    </section>
  );
}
