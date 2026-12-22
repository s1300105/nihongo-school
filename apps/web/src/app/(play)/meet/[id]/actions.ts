"use server";

import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";
import { NOT_SAVED, saveOnce } from "@/lib/server/save";

/** Saves a finished meeting on the road: `said` of the `total` turns right. The database decides the reward. (No revalidation: the
 * talk plays on the town's map, which must not reload under it; the pages that list meetings are made per visit.) */
export async function finishMeet(placeId: string, key: string, said: number, total: number): Promise<Reward | { error: string }> {
  const s = await requireSession();
  const t = Math.min(Math.max(1, Math.round(total)), 10);
  const saved = await saveOnce(s, key, "meet", { place: placeId, said: Math.min(Math.max(0, Math.round(said)), t), total: t });
  if (!saved) return NOT_SAVED;
  return saved.reward;
}
