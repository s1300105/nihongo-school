"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";
import { gradesFrom } from "@/lib/memory";
import { recordMemory } from "@/lib/server/memory";

/** Saves a speed review round; the database decides the XP (the first three rounds a day give XP). Each word
 * asked then gets one grade in the student's memory from its answers this round (`oks` follows `items`). */
export async function finishSpeedRound(rank: string, items: string[], correct: number, total: number, oks: boolean[] = []): Promise<Reward | { error: string }> {
  const s = await requireSession();
  const { data, error } = await s.supabase.rpc("finish_speed_round", { p_rank: rank, p_correct: correct, p_total: Math.max(1, total), p_items: items.slice(0, 400) });
  if (error || !data) return { error: "Could not save. Check your connection." };
  try {
    const asked = items.slice(0, 400);
    await recordMemory(s.userId, rank, gradesFrom(asked.map((c) => [c]), oks.slice(0, asked.length)));
  } catch (e) {
    console.error("memory not saved", e);
  }
  revalidatePath("/practice");
  return data as Reward;
}
