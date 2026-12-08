import { CheckCircle2, Flag, Route } from "lucide-react";
import { Card, PageHeader, Stat } from "@/components/ui";
import { requireSession } from "@/lib/auth";
import { loadRoadmap } from "@/lib/server/roadmap";
import { loadThisWeek } from "@/lib/student";
import { RoadmapPath } from "./roadmap-view";

const LEVEL_EN: Record<string, string> = { intro: "Intro", beginner: "Beginner", intermediate: "Intermediate" };

export default async function RoadmapPage() {
  const s = await requireSession();
  const w = await loadThisWeek(s);
  if (!w.student?.level) {
    return (
      <Card title="Roadmap">
        <p className="text-sm text-stone-600">Take the level check first: your roadmap follows your level.</p>
      </Card>
    );
  }
  const { data: me } = await s.supabase.from("students").select("created_at").eq("id", s.userId).maybeSingle();
  const nodes = await loadRoadmap(s, { level: w.student.level, tz: w.tz, currentWeek: w.week, joinedAt: me?.created_at ?? null });
  const past = nodes.filter((n) => n.status === "done" || n.status === "partial" || n.status === "current");
  const complete = nodes.filter((n) => n.status === "done").length;
  const steps = past.reduce((a, n) => a + n.doneCount, 0);

  return (
    <>
      <PageHeader
        eyebrow={`${LEVEL_EN[w.student.level] ?? w.student.level} course`}
        title="Your roadmap"
        description="One set a week: prepare, practise with AI, talk in your lesson, then review. Each set you finish is a step along the way."
      />
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Sets completed" value={complete} icon={CheckCircle2} tone="green" hint="All four steps done" />
        <Stat label="Weeks on the road" value={past.length} icon={Route} tone="brand" hint="Since you started" />
        <Stat label="Steps done" value={`${steps} / ${past.length * 4}`} icon={Flag} hint="Across those weeks" />
      </div>
      <Card title="Week by week" description="Finished sets turn green. Unfinished steps can still be caught up.">
        <RoadmapPath nodes={nodes} />
      </Card>
    </>
  );
}
