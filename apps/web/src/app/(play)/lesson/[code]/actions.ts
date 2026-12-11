"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";

/** Saves a finished part: a run with its score. The database decides the reward. */
export async function finishLesson(setId: string, part: number, correct: number, total: number): Promise<Reward | { error: string }> {
  const s = await requireSession();
  const { data: run, error: e1 } = await s.supabase.rpc("start_lesson", { p_set: setId, p_part: part });
  if (e1 || !run) return { error: "Could not save. Check your connection." };
  const { data, error } = await s.supabase.rpc("finish_lesson", { p_run: run, p_correct: correct, p_total: total });
  if (error || !data) return { error: "Could not save. Check your connection." };
  revalidatePath("/home");
  return data as Reward;
}
