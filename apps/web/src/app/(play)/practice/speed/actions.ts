"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";
import { gradesFrom, missedFrom } from "@/lib/memory";
import { recordMemory } from "@/lib/server/memory";
import { NOT_SAVED, saveOnce } from "@/lib/server/save";

/** Saves a speed review round; the database decides the XP (the first three rounds a day give XP). Each word
 * asked then gets one grade in the student's memory from its answers this round (`oks` follows `items`). */
export async function finishSpeedRound(rank: string, key: string, items: string[], correct: number, total: number, oks: boolean[] = []): Promise<Reward | { error: string }> {
  const s = await requireSession();
  const saved = await saveOnce(s, key, "speed", { rank, correct, total: Math.max(1, total), items: items.slice(0, 400) });
  if (!saved) return NOT_SAVED;
  try {
    const asked = items.slice(0, 400);
    const tested = asked.map((c) => [c]);
    if (!saved.again) await recordMemory(s.userId, rank, gradesFrom(tested, oks.slice(0, asked.length)), missedFrom(tested, oks.slice(0, asked.length)));
  } catch (e) {
    console.error("memory not saved", e);
  }
  revalidatePath("/practice");
  return saved.reward;
}
