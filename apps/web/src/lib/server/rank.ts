import "server-only";
import type { Session } from "@/lib/auth";
import type { RankProgress } from "@/lib/rank";

export async function loadRankProgress(s: Session): Promise<RankProgress | null> {
  const { data, error } = await s.supabase.rpc("rank_progress");
  if (error) throw new Error(error.message);
  return ((data as RankProgress[] | null) ?? [])[0] ?? null;
}

/** Ranks the student has cleared, with the date of each promotion. */
export async function loadRankHistory(s: Session) {
  const { data } = await s.supabase
    .from("rank_history")
    .select("from_rank, to_rank, reason, created_at")
    .eq("student_id", s.userId)
    .order("created_at");
  return data ?? [];
}
