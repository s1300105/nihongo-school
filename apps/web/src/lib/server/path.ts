import "server-only";
import type { Session } from "@/lib/auth";
import { addDays, buildPath, type PathSet, type PathUnitInfo } from "@/lib/path";
import { weekStart } from "@/lib/week";

/** The signed-in student's path through their rank: every unit and lesson, with their progress on each set. */
export async function loadPath(s: Session, opts: { rank: string; tz: string; currentWeek: string; since: string | null }) {
  const [{ data: units }, { data: sets }, { data: schedule }] = await Promise.all([
    s.supabase.from("units").select("id, position, title, goal, focus, lessons").eq("rank", opts.rank).order("position"),
    s.supabase
      .from("sets")
      .select("id, code, title, material_type, unit_id, unit_lesson")
      .eq("level", opts.rank)
      .eq("status", "published"),
    s.supabase
      .from("set_schedule")
      .select("week_start, set_id")
      .eq("level", opts.rank)
      .lte("week_start", addDays(opts.currentWeek, 14))
      .order("week_start"),
  ]);
  // A set's week is the first one it was scheduled for.
  const weekOf = new Map<string, string>();
  for (const r of schedule ?? []) if (!weekOf.has(r.set_id as string)) weekOf.set(r.set_id as string, r.week_start as string);

  const ids = (sets ?? []).map((x) => x.id as string);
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

  return buildPath({
    units: (units ?? []) as PathUnitInfo[],
    sets: (sets ?? []) as PathSet[],
    weekOf,
    currentWeek: opts.currentWeek,
    joinedWeek: opts.since ? weekStart(new Date(opts.since), opts.tz) : opts.currentWeek,
    progress: {
      prepDone: new Set((prep ?? []).filter((p) => p.completed_at).map((p) => p.set_id as string)),
      practiced: new Set((practice ?? []).filter((p) => p.status !== "active").map((p) => p.set_id as string)),
      attended: new Set(
        (attendance ?? []).map((a) => (a.lessons as unknown as { set_id: string | null } | null)?.set_id).filter((x): x is string => !!x),
      ),
      cards: cardStats,
    },
  });
}
