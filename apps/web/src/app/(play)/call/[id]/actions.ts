"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";
import { NOT_SAVED, saveOnce } from "@/lib/server/save";

/** Saves a finished phone call: `said` of the `total` turns right. The database decides the reward. */
export async function finishCall(placeId: string, key: string, said: number, total: number): Promise<Reward | { error: string }> {
  const s = await requireSession();
  const t = Math.min(Math.max(1, Math.round(total)), 10);
  const saved = await saveOnce(s, key, "call", { place: placeId, said: Math.min(Math.max(0, Math.round(said)), t), total: t });
  if (!saved) return NOT_SAVED;
  revalidatePath("/practice");
  return saved.reward;
}
