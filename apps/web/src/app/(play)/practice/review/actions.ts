"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";
import { gradesFrom } from "@/lib/memory";
import { recordMemory } from "@/lib/server/memory";

/**
 * Saves a memory review: the database decides the reward (XP for the first three reviews a day, cucumbers when
 * all of Kappa's homework is fixed); then every item the review tested gets one grade in the student's memory.
 * `tested` and `firsts` follow the review's exercises; `homework` are the indices of the homework exercises.
 */
export async function finishMemoryReview(
  rank: string,
  tested: string[][],
  homework: number[],
  correct: number,
  total: number,
  firsts: (boolean | null)[] = [],
): Promise<Reward | { error: string }> {
  const s = await requireSession();
  const hw = homework.filter((i) => Number.isInteger(i) && i >= 0 && i < firsts.length).slice(0, 5);
  const fixed = hw.filter((i) => firsts[i] === true).length;
  const { data, error } = await s.supabase.rpc("finish_memory_review", {
    p_rank: rank,
    p_correct: Math.min(correct, 60),
    p_total: Math.min(Math.max(1, total), 60),
    p_homework_fixed: fixed,
    p_homework_total: hw.length,
  });
  if (error || !data) return { error: "Could not save. Check your connection." };
  try {
    await recordMemory(s.userId, rank, gradesFrom(tested.slice(0, 60), firsts.slice(0, 60)));
  } catch (e) {
    console.error("memory not saved", e);
  }
  revalidatePath("/practice");
  return data as Reward;
}
