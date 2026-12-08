import "server-only";
import type { Session } from "@/lib/auth";
import { addDays, buildRoadmap, type RoadmapSetInfo } from "@/lib/roadmap";
import { weekStart } from "@/lib/week";

const MAX_PAST_WEEKS = 26;

/** The signed-in student's roadmap at their level: from their first week to two weeks ahead. */
export async function loadRoadmap(s: Session, opts: { level: string; tz: string; currentWeek: string; joinedAt: string | null }) {
  const joined = opts.joinedAt ? weekStart(new Date(opts.joinedAt), opts.tz) : opts.currentWeek;
  const earliest = addDays(opts.currentWeek, -7 * MAX_PAST_WEEKS);
  const firstWeek = joined > earliest ? joined : earliest;
  const lastWeek = addDays(opts.currentWeek, 14);
  const { data: rows } = await s.supabase
    .from("set_schedule")
    .select("week_start, sets(id, code, title, material_type)")
    .eq("level", opts.level)
    .gte("week_start", firstWeek)
    .lte("week_start", lastWeek)
    .order("week_start");
  const schedule = (rows ?? []).map((r) => ({ week: r.week_start as string, set: (r.sets as unknown as RoadmapSetInfo | null) ?? null }));
  const ids = schedule.map((r) => r.set?.id).filter((x): x is string => !!x);
  const none = { data: [] as never[] };
  const [{ data: prep }, { data: practice }, { data: attendance }, { data: cards }, { data: reviews }] = ids.length
    ? await Promise.all([
        s.supabase.from("prep_progress").select("set_id, completed_at").eq("student_id", s.userId).in("set_id", ids),
        s.supabase.from("practice_sessions").select("set_id, status").eq("student_id", s.userId).in("set_id", ids),
        s.supabase.from("lesson_attendance").select("attended, lessons!inner(set_id)").eq("student_id", s.userId).eq("attended", true),
        s.supabase.from("cards").select("id, set_id").eq("student_id", s.userId).eq("kind", "expression").in("set_id", ids),
        s.supabase.from("card_reviews").select("card_id, cards!inner(student_id, set_id)").eq("cards.student_id", s.userId).in("cards.set_id", ids).limit(5000),
      ])
    : [none, none, none, none, none];
  const reviewed = new Set((reviews ?? []).map((r) => r.card_id as string));
  const cardStats = new Map<string, { total: number; reviewed: number }>();
  for (const c of cards ?? []) {
    const v = cardStats.get(c.set_id as string) ?? { total: 0, reviewed: 0 };
    v.total++;
    if (reviewed.has(c.id as string)) v.reviewed++;
    cardStats.set(c.set_id as string, v);
  }
  return buildRoadmap({
    currentWeek: opts.currentWeek,
    firstWeek,
    upcomingWeeks: 2,
    schedule,
    prepDone: new Set((prep ?? []).filter((p) => p.completed_at).map((p) => p.set_id as string)),
    practiced: new Set((practice ?? []).filter((p) => p.status !== "active").map((p) => p.set_id as string)),
    attended: new Set(
      (attendance ?? []).map((a) => (a.lessons as unknown as { set_id: string | null } | null)?.set_id).filter((x): x is string => !!x),
    ),
    cards: cardStats,
  });
}
