import "server-only";
import type { Session } from "@/lib/auth";
import { weekStart } from "@/lib/week";

export type ThisWeek = Awaited<ReturnType<typeof loadThisWeek>>;

/** The student's profile, this week's set for their level and their next lesson. */
export async function loadThisWeek(s: Session) {
  const { supabase, userId } = s;
  const [{ data: profile }, { data: student }] = await Promise.all([
    supabase.from("profiles").select("display_name, timezone").eq("id", userId).single(),
    supabase.from("students").select("level, status, goal, recording_consent_at").eq("id", userId).single(),
  ]);
  const tz = profile?.timezone || "UTC";
  const week = weekStart(new Date(), tz);
  let set: { id: string; code: string; title: string; material_type: string } | null = null;
  if (student?.level) {
    const { data } = await supabase
      .from("set_schedule")
      .select("set_id, sets(id, code, title, material_type, status)")
      .eq("level", student.level)
      .eq("week_start", week)
      .maybeSingle();
    const joined = (data?.sets ?? null) as unknown as { id: string; code: string; title: string; material_type: string } | null;
    set = joined;
  }
  const { data: lessons } = await supabase
    .from("lessons")
    .select("id, starts_at, status, set_id, groups(name, zoom_url)")
    .gte("starts_at", new Date(Date.now() - 2 * 3600_000).toISOString())
    .neq("status", "cancelled")
    .order("starts_at")
    .limit(1);
  const nextLesson = (lessons?.[0] ?? null) as
    | { id: string; starts_at: string; status: string; groups: { name: string; zoom_url: string | null } | null }
    | null;
  return { profile, student, tz, week, set, nextLesson };
}
