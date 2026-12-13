"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";

/** Saves a finished place lesson and the items it showed. The database decides the reward. */
export async function finishPlaceLesson(placeId: string, lesson: number, items: string[], correct: number, total: number): Promise<Reward | { error: string }> {
  const s = await requireSession();
  const { data: run, error: e1 } = await s.supabase.rpc("start_place_lesson", { p_place: placeId, p_lesson: lesson });
  if (e1 || !run) return { error: "Could not save. Check your connection." };
  const { data, error } = await s.supabase.rpc("finish_place_lesson", { p_run: run, p_correct: correct, p_total: total, p_items: items.slice(0, 500) });
  if (error || !data) return { error: "Could not save. Check your connection." };
  revalidatePath("/home");
  return data as Reward;
}
