import "server-only";
import type { Session } from "@/lib/auth";
import { buildPath, type PathSet, type PathUnitInfo } from "@/lib/path";

/**
 * For the trial: while the development account switcher is on (DEV_SWITCH=1), every lesson, talk and place on
 * the journey can be visited, whatever has been done. It goes when the switcher goes, before launch.
 */
export const OPEN_ALL = process.env.DEV_SWITCH === "1";

/** The signed-in student's path through a rank: every unit, lesson and talk, with their progress. */
export async function loadPath(s: Session, opts: { rank: string }) {
  const [{ data: units }, { data: sets }, { data: runs }, { data: talks }] = await Promise.all([
    s.supabase.from("units").select("id, position, title, goal, focus, lessons").eq("rank", opts.rank).order("position"),
    s.supabase.from("sets").select("id, code, title, material_type, unit_id, unit_lesson").eq("level", opts.rank).eq("status", "published"),
    s.supabase.from("lesson_runs").select("set_id, part").eq("student_id", s.userId).not("finished_at", "is", null).limit(5000),
    s.supabase.from("practice_sessions").select("unit_id").eq("student_id", s.userId).eq("status", "finished").not("unit_id", "is", null),
  ]);
  const parts = new Map<string, Set<number>>();
  for (const r of runs ?? []) {
    const v = parts.get(r.set_id as string) ?? new Set<number>();
    v.add(r.part as number);
    parts.set(r.set_id as string, v);
  }
  return buildPath({
    units: (units ?? []) as PathUnitInfo[],
    sets: (sets ?? []) as PathSet[],
    progress: { parts, talks: new Set((talks ?? []).map((t) => t.unit_id as string)) },
    openAll: OPEN_ALL,
  });
}
