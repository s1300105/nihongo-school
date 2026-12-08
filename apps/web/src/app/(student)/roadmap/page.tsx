import { Card, PageHeader } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { rankName } from "@/lib/rank";
import { loadPath } from "@/lib/server/path";
import { loadRankHistory, loadRankProgress } from "@/lib/server/rank";
import { loadThisWeek } from "@/lib/student";
import { LessonPath } from "./path-view";
import { FinalStop, RankHero, RequirementList } from "./rank-view";

export default async function RoadmapPage() {
  const s = await requireSession();
  const w = await loadThisWeek(s);
  if (!w.student?.level) {
    return (
      <Card title="Roadmap">
        <p className="text-sm text-stone-600">Take the level check first: your roadmap starts at your rank.</p>
      </Card>
    );
  }
  const [progress, history] = await Promise.all([loadRankProgress(s), loadRankHistory(s)]);
  const units = await loadPath(s, { rank: w.student.level, tz: w.tz, currentWeek: w.week, since: progress?.since ?? null });
  const cleared: Record<string, string> = {};
  for (const h of history) if (h.from_rank && h.reason === "test") cleared[h.from_rank] = h.created_at;
  const rank = rankName(w.student.level);
  const lessons = units.reduce((a, u) => a + u.items.length, 0);

  return (
    <>
      <PageHeader
        title="Your roadmap"
        description="Each rank is a path of units, one lesson a week. Finish the path, then pass the final test to move up."
      />
      {progress ? (
        <section className="overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-[var(--shadow-lift)]">
          <RankHero p={progress} cleared={cleared} />
          <div className="grid gap-8 p-4 sm:p-6 lg:grid-cols-[1fr_18rem]">
            <div className="min-w-0">
              <h2 className="text-base font-semibold tracking-tight">Your {rank} path</h2>
              <p className="mt-0.5 mb-6 text-sm text-stone-500">
                {units.filter((u) => !u.extra).length} units, {lessons} lessons. One lesson a week; tap a finished lesson to look at it again.
              </p>
              <LessonPath units={units} goal={<FinalStop p={progress} />} />
            </div>
            <aside className="self-start rounded-2xl bg-stone-50 p-5 ring-1 ring-inset ring-stone-200/70 lg:sticky lg:top-6">
              <RequirementList p={progress} />
            </aside>
          </div>
        </section>
      ) : (
        <Card title={`${rank} path`}>
          <LessonPath units={units} />
        </Card>
      )}
    </>
  );
}
