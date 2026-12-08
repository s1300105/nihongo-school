import "server-only";
import type { Session } from "@/lib/auth";
import { buildPath, type LiveBooking, type PathSet, type PathUnitInfo } from "@/lib/path";

/** The signed-in student's path through a rank: every unit, lesson and Live, with their progress. */
export async function loadPath(s: Session, opts: { rank: string }) {
  const [{ data: units }, { data: sets }, { data: lives }] = await Promise.all([
    s.supabase.from("units").select("id, position, title, goal, focus, lessons").eq("rank", opts.rank).order("position"),
    s.supabase.from("sets").select("id, code, title, material_type, unit_id, unit_lesson").eq("level", opts.rank).eq("status", "published"),
    s.supabase.rpc("my_lives"),
  ]);
  const ids = (sets ?? []).map((x) => x.id as string);
  const none = { data: [] as never[] };
  const [{ data: prep }, { data: practice }, { data: cards }, { data: reviews }] = ids.length
    ? await Promise.all([
        s.supabase.from("prep_progress").select("set_id, completed_at").eq("student_id", s.userId).in("set_id", ids),
        s.supabase.from("practice_sessions").select("set_id, status").eq("student_id", s.userId).in("set_id", ids),
        s.supabase.from("cards").select("id, set_id").eq("student_id", s.userId).eq("kind", "expression").in("set_id", ids),
        s.supabase.from("card_reviews").select("card_id, cards!inner(student_id, set_id)").eq("cards.student_id", s.userId).in("cards.set_id", ids).limit(5000),
      ])
    : [none, none, none, none];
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
    progress: {
      prepDone: new Set((prep ?? []).filter((p) => p.completed_at).map((p) => p.set_id as string)),
      practiced: new Set((practice ?? []).filter((p) => p.status !== "active").map((p) => p.set_id as string)),
      cards: cardStats,
      lives: ((lives ?? []) as LiveRow[]).filter((l) => l.unit_id).map(toBooking),
    },
  });
}

type LiveRow = { lesson_id: string; unit_id: string | null; starts_at: string; status: string; teacher_name: string | null; meeting_url: string | null; attended: boolean };

const toBooking = (l: LiveRow): LiveBooking => ({
  lessonId: l.lesson_id,
  unitId: l.unit_id!,
  startsAt: l.starts_at,
  status: l.status,
  teacher: l.teacher_name,
  meetingUrl: l.meeting_url,
  attended: l.attended,
});
