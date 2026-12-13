"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";

/** Saves a speed review round; the database decides the XP (the first three rounds a day give XP). */
export async function finishSpeedRound(rank: string, items: string[], correct: number, total: number): Promise<Reward | { error: string }> {
  const s = await requireSession();
  const { data, error } = await s.supabase.rpc("finish_speed_round", { p_rank: rank, p_correct: correct, p_total: Math.max(1, total), p_items: items.slice(0, 400) });
  if (error || !data) return { error: "Could not save. Check your connection." };
  revalidatePath("/practice");
  return data as Reward;
}
