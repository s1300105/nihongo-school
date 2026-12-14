"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";
import { gradesFrom } from "@/lib/memory";
import { recordMemory } from "@/lib/server/memory";

/**
 * Saves a finished place lesson and the items it showed; the database decides the reward. Then each item the
 * lesson tested gets one grade in the student's memory, from the first answers (`tested` and `firsts` follow the
 * lesson's exercises). Memory is written after the reward: a failure there does not lose the lesson.
 */
export async function finishPlaceLesson(
  placeId: string,
  lesson: number,
  rank: string,
  items: string[],
  tested: string[][],
  correct: number,
  total: number,
  firsts: (boolean | null)[] = [],
): Promise<Reward | { error: string }> {
  const s = await requireSession();
  const { data: run, error: e1 } = await s.supabase.rpc("start_place_lesson", { p_place: placeId, p_lesson: lesson });
  if (e1 || !run) return { error: "Could not save. Check your connection." };
  const { data, error } = await s.supabase.rpc("finish_place_lesson", { p_run: run, p_correct: correct, p_total: total, p_items: items.slice(0, 500) });
  if (error || !data) return { error: "Could not save. Check your connection." };
  try {
    await recordMemory(s.userId, rank, gradesFrom(tested.slice(0, 200), firsts.slice(0, 200)));
  } catch (e) {
    console.error("memory not saved", e);
  }
  revalidatePath("/home");
  revalidatePath("/practice");
  return data as Reward;
}
