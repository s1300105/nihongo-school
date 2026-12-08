import { Card, PageHeader } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { rankName } from "@/lib/rank";
import { loadRankHistory, loadRankProgress } from "@/lib/server/rank";
import { loadRoadmap } from "@/lib/server/roadmap";
import { loadThisWeek } from "@/lib/student";
import { GoalNode, RankHero, RequirementList } from "./rank-view";
import { RoadmapPath } from "./roadmap-view";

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
  const nodes = await loadRoadmap(s, { level: w.student.level, tz: w.tz, currentWeek: w.week, since: progress?.since ?? null });
  const cleared: Record<string, string> = {};
  for (const h of history) if (h.from_rank && h.reason === "test") cleared[h.from_rank] = h.created_at;
  const rank = rankName(w.student.level);

  return (
    <>
      <PageHeader
        title="Your roadmap"
        description="Five ranks, N5 to N1, like the JLPT. Each rank takes months of weekly sets; when the work is done and your teacher agrees, pass the final test to move up."
      />
      {progress ? (
        <section className="overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-[var(--shadow-lift)]">
          <RankHero p={progress} cleared={cleared} />
          <div className="grid gap-8 p-5 sm:p-6 lg:grid-cols-[1fr_18rem]">
            <div className="min-w-0">
              <h2 className="text-base font-semibold tracking-tight">Your {rank} roadmap</h2>
              <p className="mt-0.5 mb-5 text-sm text-stone-500">One set a week. Finished sets turn green; unfinished steps can still be caught up.</p>
              <RoadmapPath nodes={nodes} goal={<GoalNode p={progress} />} />
            </div>
            <aside className="order-first self-start lg:order-none rounded-2xl bg-stone-50 p-5 ring-1 ring-inset ring-stone-200/70 lg:sticky lg:top-6">
              <RequirementList p={progress} />
            </aside>
          </div>
        </section>
      ) : (
        <Card title={`${rank} sets, week by week`}>
          <RoadmapPath nodes={nodes} />
        </Card>
      )}
    </>
  );
}
