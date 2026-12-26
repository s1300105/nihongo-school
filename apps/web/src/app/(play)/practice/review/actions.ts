"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";
import { gradesFrom, missedFrom } from "@/lib/memory";
import { recordMemory } from "@/lib/server/memory";
import { NOT_SAVED, saveOnce } from "@/lib/server/save";

/**
 * Saves a memory review: the database decides the reward (XP for the first three reviews a day, cucumbers when
 * all of Kappa's homework is fixed); then every item the review tested gets one grade in the student's memory.
 * `tested` and `firsts` follow the review's exercises; `homework` are the indices of the homework exercises;
 * `about`, the items a wrong answer to each is a mistake in; `used`, the items due that its pages only use (a wrong answer does not count against them).
 */
export async function finishMemoryReview(
  rank: string,
  tested: string[][],
  about: string[][],
  homework: number[],
  used: string[],
  key: string,
  correct: number,
  total: number,
  firsts: (boolean | null)[] = [],
): Promise<Reward | { error: string }> {
  const s = await requireSession();
  const hw = homework.filter((i) => Number.isInteger(i) && i >= 0 && i < firsts.length).slice(0, 5);
  const fixed = hw.filter((i) => firsts[i] === true).length;
  const saved = await saveOnce(s, key, "review", {
    rank,
    correct: Math.min(correct, 60),
    total: Math.min(Math.max(1, total), 60),
    homework_fixed: fixed,
    homework_total: hw.length,
  });
  if (!saved) return NOT_SAVED;
  try {
    if (!saved.again) await recordMemory(s.userId, rank, gradesFrom(tested.slice(0, 60), firsts.slice(0, 60), new Set(used)), missedFrom(tested.slice(0, 60), firsts.slice(0, 60), about.slice(0, 60)));
  } catch (e) {
    console.error("memory not saved", e);
  }
  revalidatePath("/practice");
  return saved.reward;
}
