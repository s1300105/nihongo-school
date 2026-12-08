import { Card, PageHeader } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { rankName } from "@/lib/rank";
import { loadRankHistory, loadRankProgress } from "@/lib/server/rank";
import { loadRoadmap } from "@/lib/server/roadmap";
import { loadThisWeek } from "@/lib/student";
import { RankLadder, RankRequirements } from "./rank-view";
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
        eyebrow={`Rank ${rank}`}
        title="Your roadmap"
        description="Five ranks, N5 to N1, like the JLPT. Each rank takes months of weekly sets; when you have done the work and your teacher agrees, pass the final test to move up."
      />
      <Card>
        <RankLadder rank={w.student.level} cleared={cleared} />
      </Card>
      {progress ? (
        <Card title={`Road to ${rankName(progress.next_rank) === "—" ? "the top" : rankName(progress.next_rank)}`}>
          <RankRequirements p={progress} />
        </Card>
      ) : null}
      <Card title={`${rank} sets, week by week`} description="Finished sets turn green. Unfinished steps can still be caught up.">
        <RoadmapPath nodes={nodes} />
      </Card>
    </>
  );
}
