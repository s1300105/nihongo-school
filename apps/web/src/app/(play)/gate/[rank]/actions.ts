"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";
import { GATE_TOTAL, scoreGate, type GatePart } from "@/lib/lesson/gate";
import { gradesFrom } from "@/lib/memory";
import { recordMemory } from "@/lib/server/memory";
import { isGateRank } from "@/lib/server/gate";

/**
 * Saves a try at the tengu's gate: the database checks the gate is open, decides pass or fail (24 of 30) and the
 * reward. Every item the test asked gets one grade in the student's memory, so what was missed comes back in the
 * next memory review. Then the result is shown. `parts` and `tested` follow the test's exercises.
 */
export async function finishGate(
  rank: string,
  parts: GatePart[],
  tested: string[][],
  _correct: number,
  _total: number,
  firsts: (boolean | null)[] = [],
): Promise<Reward | { error: string }> {
  const s = await requireSession();
  if (!isGateRank(rank)) return { error: "There is no such gate." };
  const asked = parts.slice(0, GATE_TOTAL);
  const score = scoreGate(asked, firsts.slice(0, GATE_TOTAL));
  const missed = [...new Set(asked.flatMap((_, i) => (firsts[i] ? [] : (tested[i] ?? []).slice(0, 3))))].slice(0, 30);
  const { data, error } = await s.supabase.rpc("finish_gate_test", {
    p_rank: rank,
    p_words: Math.min(score.words, 10),
    p_grammar: Math.min(score.grammar, 10),
    p_reading: Math.min(score.reading, 10),
    p_missed: missed,
  });
  if (error || !data) return { error: "Could not save. Check your connection." };
  try {
    await recordMemory(s.userId, rank, gradesFrom(tested.slice(0, GATE_TOTAL), firsts.slice(0, GATE_TOTAL)));
  } catch (e) {
    console.error("memory not saved", e);
  }
  revalidatePath("/home");
  revalidatePath("/profile");
  redirect(`/gate/${rank}?run=${(data as { run: string }).run}`);
}
