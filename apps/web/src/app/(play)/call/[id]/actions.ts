"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";

/** Saves a finished phone call: `said` of the `total` turns right. The database decides the reward. */
export async function finishCall(placeId: string, said: number, total: number): Promise<Reward | { error: string }> {
  const s = await requireSession();
  const t = Math.min(Math.max(1, Math.round(total)), 10);
  const { data, error } = await s.supabase.rpc("finish_call", { p_place: placeId, p_said: Math.min(Math.max(0, Math.round(said)), t), p_total: t });
  if (error || !data) return { error: "Could not save. Check your connection." };
  revalidatePath("/practice");
  return data as Reward;
}
