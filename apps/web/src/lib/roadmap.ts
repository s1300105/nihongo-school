/** A student's roadmap: one node per weekly set, each with its four steps. Pure; data comes from lib/server/roadmap. */

export const STEP_KEYS = ["prep", "practice", "lesson", "review"] as const;
export type StepKey = (typeof STEP_KEYS)[number];
export const STEP_LABEL: Record<StepKey, string> = { prep: "Prepare", practice: "Practise", lesson: "Lesson", review: "Review" };

export type RoadmapSetInfo = { id: string; code: string; title: string; material_type: string };
export type NodeStatus = "done" | "partial" | "current" | "upcoming";
export type RoadmapNode = {
  week: string; // Monday, YYYY-MM-DD
  set: RoadmapSetInfo | null; // null for a week whose set is not published yet
  status: NodeStatus;
  steps: Record<StepKey, boolean>;
  doneCount: number;
  opensOn: string | null; // for upcoming weeks: the Friday the set is published
};

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function buildRoadmap(input: {
  currentWeek: string;
  firstWeek: string; // the student's first week (nodes before it are left out)
  upcomingWeeks: number;
  schedule: { week: string; set: RoadmapSetInfo | null }[];
  prepDone: Set<string>;
  practiced: Set<string>;
  attended: Set<string>;
  cards: Map<string, { total: number; reviewed: number }>;
}): RoadmapNode[] {
  const byWeek = new Map(input.schedule.map((r) => [r.week, r.set]));
  const lastWeek = addDays(input.currentWeek, 7 * input.upcomingWeeks);
  const nodes: RoadmapNode[] = [];
  for (let week = input.firstWeek; week <= lastWeek; week = addDays(week, 7)) {
    const scheduled = byWeek.has(week);
    const set = byWeek.get(week) ?? null;
    const upcoming = week > input.currentWeek;
    // Past weeks with nothing scheduled are skipped; upcoming weeks always show, as a placeholder.
    if (!scheduled && !upcoming) continue;
    const id = set?.id ?? "";
    const c = input.cards.get(id);
    const steps: Record<StepKey, boolean> = {
      prep: !!set && input.prepDone.has(id),
      practice: !!set && input.practiced.has(id),
      lesson: !!set && input.attended.has(id),
      review: !!c && c.total > 0 && c.reviewed >= c.total,
    };
    const doneCount = STEP_KEYS.filter((k) => steps[k]).length;
    const status: NodeStatus = upcoming ? "upcoming" : week === input.currentWeek ? "current" : doneCount === 4 ? "done" : "partial";
    nodes.push({ week, set, status, steps, doneCount, opensOn: upcoming ? addDays(week, -3) : null });
  }
  return nodes;
}

/** The first step of a node that is not done yet, if any. */
export function nextMissing(node: RoadmapNode): StepKey | null {
  return STEP_KEYS.find((k) => !node.steps[k]) ?? null;
}
