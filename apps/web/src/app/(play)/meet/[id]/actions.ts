"use server";

import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";

/** Saves a finished meeting on the road: `said` of the `total` turns right. The database decides the reward. (No revalidation: the
 * talk plays on the town's map, which must not reload under it; the pages that list meetings are made per visit.) */
export async function finishMeet(placeId: string, said: number, total: number): Promise<Reward | { error: string }> {
  const s = await requireSession();
  const t = Math.min(Math.max(1, Math.round(total)), 10);
  const { data, error } = await s.supabase.rpc("finish_meet", { p_place: placeId, p_said: Math.min(Math.max(0, Math.round(said)), t), p_total: t });
  if (error || !data) return { error: "Could not save. Check your connection." };
  return data as Reward;
}
