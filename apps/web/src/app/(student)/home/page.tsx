import { ArrowRight, CalendarClock, Clock } from "lucide-react";
import Link from "next/link";
import { Card, Empty, PageHeader } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { limits } from "@/lib/env";
import { loadRankHistory, loadRankProgress } from "@/lib/server/rank";
import { currentLesson } from "@/lib/path";
import { loadPath } from "@/lib/server/path";
import { loadThisWeek } from "@/lib/student";
import { formatDateTime } from "@/lib/week";
import { LessonPath } from "../roadmap/path-view";
import { FinalStop, RankHero, RequirementList } from "../roadmap/rank-view";
import { rateLesson } from "./actions";
import { StarRating } from "./star-rating";
import { WeekCard } from "./week-card";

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
        <h1 className="text-3xl font-bold tracking-tight">Let&apos;s find your level</h1>
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-sm font-semibold">
          <Clock className="size-4" aria-hidden /> 5 min
        </p>
        <Link href="/placement" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-brand-strong shadow-sm hover:bg-brand-soft">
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
  const units = await loadPath(s, {
    rank: w.student.level,
    tz: w.tz,
    currentWeek: w.week,
    since: rank?.since ?? null,
  });

  // The last lesson the student attended in the past 3 days and has not rated yet.
  const { data: recent } = await s.supabase.from("lesson_attendance").select("lesson_id, lessons(starts_at)").eq("student_id", s.userId).eq("attended", true).limit(5);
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

  const history = await loadRankHistory(s);
  const cleared: Record<string, string> = {};
  for (const h of history) if (h.from_rank && h.reason === "test") cleared[h.from_rank] = h.created_at;
  const weekCard = set ? (
    <WeekCard
      step={nextStep ?? 4}
      done={doneFlags}
      setTitle={set.title}
      setCode={set.code}
      activePractice={active?.id ?? null}
      canStart={canStart}
      lessonAt={lessonAt}
      lessonShort={
        lesson
          ? new Intl.DateTimeFormat("en-GB", {
              weekday: "short",
              hour: "2-digit",
              minute: "2-digit",
              timeZone: w.tz,
            }).format(new Date(lesson.starts_at))
          : null
      }
      zoom={lesson?.groups?.zoom_url ?? null}
      lessonSoon={!!lessonSoon}
      due={due}
    />
  ) : null;

  return (
    <>
      <PageHeader title={`Hi, ${firstName}`} />

      {w.student.status === "trial" || w.student.status === "cancelled" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <span>{w.student.status === "trial" ? "You are on a trial." : "Your plan is not active."} Choose a plan to join a group lesson.</span>
          <Link href="/account" className="inline-flex items-center gap-1 font-semibold underline-offset-4 hover:underline">
            Choose a plan <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      ) : null}

      {toRate ? (
        <Card title="How was your lesson?">
          <StarRating lessonId={toRate.lesson_id} action={rateLesson} />
        </Card>
      ) : null}

      {!set ? (
        <Card>
          <Empty icon={CalendarClock}>This week&apos;s set comes out on Friday.</Empty>
        </Card>
      ) : !thisWeek ? (
        weekCard
      ) : null}

      {rank ? (
        <section className="overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-[var(--shadow-lift)]">
          <RankHero p={rank} cleared={cleared} />
          <div className="grid gap-8 p-4 sm:p-6 lg:grid-cols-[1fr_18rem]">
            <div className="min-w-0">
              <LessonPath units={units} goal={<FinalStop p={rank} />} currentSlot={weekCard} />
            </div>
            <aside className="self-start rounded-2xl bg-stone-50 p-5 ring-1 ring-inset ring-stone-200/70 lg:sticky lg:top-6">
              <RequirementList p={rank} />
            </aside>
          </div>
        </section>
      ) : (
        <Card>
          <LessonPath units={units} currentSlot={weekCard} />
        </Card>
      )}
    </>
  );
}
