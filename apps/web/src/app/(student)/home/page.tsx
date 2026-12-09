import { ArrowRight, Clock } from "lucide-react";
import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { limits } from "@/lib/env";
import { loadRankHistory, loadRankProgress } from "@/lib/server/rank";
import { livesToDo, MAX_LIVES_TO_DO, nextLesson } from "@/lib/path";
import { loadPath } from "@/lib/server/path";
import { loadThisWeek } from "@/lib/student";
import { fmtLive, LessonPath, unitColor } from "../roadmap/path-view";
import { FinalStop, RankHero, RequirementList } from "../roadmap/rank-view";
import { rateLesson } from "./actions";
import { StarRating } from "./star-rating";
import { LessonCard, LivesCard } from "./lesson-card";
import { LivesButton } from "./lives-button";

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

  const [rank, units] = await Promise.all([loadRankProgress(s), loadPath(s, { rank: w.student.level })]);
  const next = nextLesson(units);
  const set = next?.lesson.set ?? null;
  // Independent reads, in parallel: this lesson's practice, the last Lives (to rate) and rank history.
  const [{ data: sessions }, { data: recent }, { data: rated }, history] = await Promise.all([
    set
      ? s.supabase.from("practice_sessions").select("id, status").eq("student_id", s.userId).eq("set_id", set.id)
      : Promise.resolve({ data: [] as { id: string; status: string }[] }),
    // The last Live the student attended in the past 3 days and has not rated yet.
    s.supabase.from("lesson_attendance").select("lesson_id, lessons(starts_at)").eq("student_id", s.userId).eq("attended", true).limit(5),
    s.supabase.from("lesson_feedback").select("lesson_id").eq("student_id", s.userId),
    loadRankHistory(s),
  ]);
  const active = (sessions ?? []).find((p) => p.status === "active");
  const finished = (sessions ?? []).filter((p) => p.status !== "active").length;
  const ratedIds = new Set((rated ?? []).map((r) => r.lesson_id));
  const toRate = (recent ?? []).find((r) => {
    const at = (r.lessons as unknown as { starts_at: string } | null)?.starts_at;
    return at && Date.now() - new Date(at).getTime() < 3 * 86_400_000 && !ratedIds.has(r.lesson_id);
  });
  const firstName = (w.profile?.display_name || "").split(" ")[0] || "there";

  const cleared: Record<string, string> = {};
  for (const h of history) if (h.from_rank && h.reason === "test") cleared[h.from_rank] = h.created_at;

  // Under the next lesson: its card, or (when it waits for a Live) the Lives to do.
  const lives = livesToDo(units);
  // A booked Live within a day gets its own card (with Join); otherwise the Live buttons on the path do.
  const soon = lives.filter((u) => u.live.booking && new Date(u.live.booking.startsAt).getTime() - Date.now() < 86_400_000);
  const slot =
    next && next.lesson.status === "waiting" ? (
      <LivesCard units={lives} tz={w.tz} waiting />
    ) : next && set ? (
      <div className="space-y-4">
        <LessonCard
          number={next.lesson.number}
          setTitle={set.title}
          setCode={set.code}
          done={[next.lesson.steps.prep, next.lesson.steps.practice, next.lesson.steps.review]}
          activePractice={active?.id ?? null}
          canStart={finished < limits.practiceSessionsPerSet()}
        />
        {soon.length ? <LivesCard units={soon} tz={w.tz} waiting={false} /> : null}
      </div>
    ) : null;

  return (
    <>
      <PageHeader
        title={`Hi, ${firstName}`}
        actions={
          <LivesButton
            max={MAX_LIVES_TO_DO}
            items={lives.map((u) => {
              const b = u.live.booking;
              return {
                unitId: u.id,
                position: u.position,
                title: u.title,
                color: unitColor(u).node,
                when: b ? fmtLive(b.startsAt, w.tz) : null,
                teacher: b?.teacher ?? null,
                join: b?.meetingUrl && new Date(b.startsAt).getTime() - Date.now() < 15 * 60_000 ? b.meetingUrl : null,
              };
            })}
          />
        }
      />

      {w.student.status === "trial" || w.student.status === "cancelled" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <span>{w.student.status === "trial" ? "You are on a trial." : "Your plan is not active."} Choose a plan to book Lives.</span>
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

      {!next && lives.length ? <LivesCard units={lives} tz={w.tz} waiting={false} /> : null}

      {rank ? (
        <section className="overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-[var(--shadow-lift)]">
          <RankHero p={rank} cleared={cleared} />
          <div className="grid gap-8 p-4 sm:p-6 lg:grid-cols-[1fr_18rem]">
            <div className="min-w-0">
              <LessonPath units={units} tz={w.tz} goal={<FinalStop p={rank} />} currentSlot={slot} />
            </div>
            <aside className="self-start rounded-2xl bg-stone-50 p-5 ring-1 ring-inset ring-stone-200/70 lg:sticky lg:top-6">
              <RequirementList p={rank} />
            </aside>
          </div>
        </section>
      ) : (
        <Card>
          <LessonPath units={units} tz={w.tz} currentSlot={slot} />
        </Card>
      )}
    </>
  );
}
