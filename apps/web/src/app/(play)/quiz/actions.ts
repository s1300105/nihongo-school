"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";
import { NOT_SAVED, saveOnce } from "@/lib/server/save";

/** Saves a word quiz; the database decides the XP (the first three quizzes a day give XP). */
export async function finishWordQuiz(rank: string, items: string[], key: string, correct: number, total: number): Promise<Reward | { error: string }> {
  const s = await requireSession();
  const saved = await saveOnce(s, key, "quiz", { rank, correct, total: Math.max(1, total), items: items.slice(0, 100) });
  if (!saved) return NOT_SAVED;
  revalidatePath("/vocabulary/quiz");
  return saved.reward;
}
