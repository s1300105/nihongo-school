"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";
import { gradesFrom, missedFrom } from "@/lib/memory";
import { recordMemory } from "@/lib/server/memory";
import { recordSentences } from "@/lib/server/sentences";
import { NOT_SAVED, saveOnce } from "@/lib/server/save";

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
  sentences: string[],
  key: string,
  correct: number,
  total: number,
  firsts: (boolean | null)[] = [],
): Promise<Reward | { error: string }> {
  const s = await requireSession();
  const saved = await saveOnce(s, key, "lesson", { place: placeId, lesson, correct, total, items: items.slice(0, 500) });
  if (!saved) return NOT_SAVED;
  try {
    if (!saved.again) await recordSentences(s.userId, rank, sentences);
  } catch (e) {
    console.error("sentences not counted", e);
  }
  try {
    if (!saved.again) await recordMemory(s.userId, rank, gradesFrom(tested.slice(0, 200), firsts.slice(0, 200)), missedFrom(tested.slice(0, 200), firsts.slice(0, 200)));
  } catch (e) {
    console.error("memory not saved", e);
  }
  revalidatePath("/home");
  revalidatePath("/practice");
  return saved.reward;
}

/** The end of an admin's trial of a lesson: nothing is saved and nothing is earned. */
export async function finishTrial(): Promise<Reward> {
  await requireAdmin();
  return { coins: 0, streak: 0, streak_before: 0 };
}
