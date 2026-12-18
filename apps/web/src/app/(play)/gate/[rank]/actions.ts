"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";
import { scoreGate, type GatePart } from "@/lib/lesson/gate";
import { gradesFrom } from "@/lib/memory";
import { adminClient } from "@/lib/server/admin";
import { recordMemory } from "@/lib/server/memory";

/**
 * Saves a try at the tengu's gate. The test given is read back from the server (its parts and items, not from the
 * browser), the first answers scored against it, and the database checks the gate is open and the test unfinished,
 * decides pass or fail (24 of 30) and the reward. Every item asked gets one grade in the student's memory, and the
 * items missed are put first in the next memory review. Then the result is shown.
 */
export async function finishGate(testId: string, _correct: number, _total: number, firsts: (boolean | null)[] = []): Promise<Reward | { error: string }> {
  const s = await requireSession();
  const db = adminClient();
  const { data: test } = await db.from("gate_tests").select("id, rank, parts, tested, finished_at").eq("id", testId).eq("student_id", s.userId).maybeSingle();
  if (!test || test.finished_at) return { error: "This test is over. Start it again from the gate." };
  const parts = test.parts as (GatePart | null)[];
  const tested = test.tested as string[][];
  const answered = parts.map((_, i) => firsts[i] ?? null);
  const score = scoreGate(parts, answered);
  const wrong = parts.flatMap((p, i) => (p && !answered[i] ? [i] : []));
  const missed = [...new Set(wrong.flatMap((i) => (tested[i] ?? []).slice(0, 3)))].slice(0, 60);
  const { data, error } = await db.rpc("finish_gate_test", {
    p_student: s.userId,
    p_test: test.id,
    p_words: score.words,
    p_grammar: score.grammar,
    p_reading: score.reading,
    p_wrong: wrong,
    p_missed: missed,
  });
  if (error || !data) return { error: "Could not save. Check your connection." };
  try {
    await recordMemory(s.userId, test.rank, gradesFrom(tested.map((t, i) => (parts[i] ? t : [])), answered));
    // What was missed comes first in the next memory review (due before anything else).
    if (missed.length)
      await db
        .from("item_memory")
        .update({ due_at: new Date(Date.now() - 30 * 86_400_000).toISOString() })
        .eq("student_id", s.userId)
        .eq("rank", test.rank)
        .in("code", missed);
  } catch (e) {
    console.error("memory not saved", e);
  }
  revalidatePath("/home");
  revalidatePath("/profile");
  redirect(`/gate/${test.rank}?run=${(data as { run: string }).run}`);
}
