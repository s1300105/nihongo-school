"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import type { Reward } from "@/lib/game";
import { gradeGate, scoreGate, type GateGiven, type GateKey, type GatePart } from "@/lib/lesson/gate";
import { gradesFrom, missedFrom } from "@/lib/memory";
import { adminClient } from "@/lib/server/admin";
import { recordMemory } from "@/lib/server/memory";

/**
 * Saves a try at the tengu's gate. The test given is read back from the server (its parts, items and right answers,
 * not from the browser), the first answers given scored against it (the browser's right or wrong is not used), and
 * the database checks the gate is open and the test unfinished,
 * decides pass or fail (24 of 30) and the reward. Every item asked gets one grade in the student's memory, and the
 * items missed are put first in the next memory review. Then the result is shown.
 */
export async function finishGate(
  testId: string,
  _key: string,
  _correct: number,
  _total: number,
  _firsts: (boolean | null)[] = [],
  given: GateGiven[] = [],
): Promise<Reward | { error: string }> {
  const s = await requireSession();
  const db = adminClient();
  const { data: test } = await db.from("gate_tests").select("id, rank, parts, tested, keys, finished_at").eq("id", testId).eq("student_id", s.userId).maybeSingle();
  if (test?.finished_at) {
    // Saved already, and the answer never reached the page (review-37): its result is shown, as it was then.
    const { data: run } = await db.from("gate_runs").select("id").eq("student_id", s.userId).eq("test_id", test.id).maybeSingle();
    if (run) redirect(`/gate/${test.rank}?run=${run.id}`);
  }
  if (!test || test.finished_at) return { error: "This test is over. Start it again from the gate." };
  const parts = test.parts as (GatePart | null)[];
  const tested = test.tested as string[][];
  const keys = test.keys as GateKey[];
  if (keys.length !== parts.length) return { error: "This test is over. Start it again from the gate." };
  const answered = gradeGate(keys, Array.isArray(given) ? given.slice(0, parts.length) : []);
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
    const scored = tested.map((t, i) => (parts[i] ? t : []));
    await recordMemory(s.userId, test.rank, gradesFrom(scored, answered), new Set([...missedFrom(scored, answered), ...missed]));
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
