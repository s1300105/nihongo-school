"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";
import { leftAfter } from "@/lib/lesson/review";
import { gradesFrom, missedFrom } from "@/lib/memory";
import { savedReward } from "@/app/(play)/actions";
import { dueNow } from "@/lib/server/review";
import { recordMemory } from "@/lib/server/memory";
import { NOT_SAVED, saveOnce } from "@/lib/server/save";

/**
 * Saves a memory review: the database decides the reward (a day studied; cucumbers when all of
 * Kappa's homework is fixed); then every item the review tested gets one grade in the student's memory.
 * `tested` and `firsts` follow the review's exercises; `homework` are the indices of the homework exercises;
 * `about`, the items a wrong answer to each is a mistake in; `used`, the items due that each only uses (lib/memory.ts);
 * `due`, how many items were due, and which of them the exercises test: what is left comes back with the reward.
 */
export async function finishMemoryReview(
  rank: string,
  tested: string[][],
  about: string[][],
  homework: number[],
  used: string[][],
  due: { count: number; tested: string[] },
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
  const grades = gradesFrom(tested.slice(0, 60), firsts.slice(0, 60), used.slice(0, 60));
  let left = leftAfter(due.count, due.tested, grades);
  try {
    if (!saved.again) await recordMemory(s.userId, rank, grades, missedFrom(tested.slice(0, 60), firsts.slice(0, 60), about.slice(0, 60)));
  } catch (e) {
    console.error("memory not saved", e);
    left = leftAfter(due.count, [], grades);
  }
  revalidatePath("/practice");
  return { ...saved.reward, due_left: left };
}

/** The result of a review that was saved, when its answer never reached the page (as savedReward), with what is due now. */
export async function savedReview(rank: string, key: string): Promise<Reward | null> {
  const reward = await savedReward(key);
  return reward && { ...reward, due_left: leftAfter(await dueNow(await requireSession(), rank), [], new Map()) };
}
