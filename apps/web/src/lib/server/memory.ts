import "server-only";
import { markAfter, MEMORY_MAX_ITEMS, scheduleMemory, type Memory, type MemoryGrade } from "@/lib/memory";
import { adminClient } from "./admin";

const RANKS = new Set(["n5", "n4", "n3", "n2", "n1"]);

/**
 * Writes one session's grades into the student's item memory (FSRS, lib/memory.ts). Only codes of the rank's
 * syllabus are kept, at most MEMORY_MAX_ITEMS. The caller has checked who the student is (their session):
 * this writes with the service role, as students cannot write memory themselves.
 * `missed`: the items answered wrong (missedFrom), which come first in Kappa's notebook until they are put right.
 */
export async function recordMemory(studentId: string, rank: string, grades: Map<string, MemoryGrade>, missed: ReadonlySet<string>, now = new Date()): Promise<number> {
  if (!RANKS.has(rank) || !grades.size) return 0;
  const db = adminClient();
  const asked = [...grades.keys()].filter((c) => /^[A-Z]\d{2,5}$/.test(c)).slice(0, MEMORY_MAX_ITEMS * 2);
  if (!asked.length) return 0;
  const [{ data: real, error: e1 }, { data: rows, error: e2 }, { data: today, error: e3 }] = await Promise.all([
    db.from("syllabus_items").select("code").eq("rank", rank).in("code", asked),
    db.from("item_memory").select("code, fsrs, due_at, stability, reps, lapses, last_grade, last_review_at, missed_right, missed_on").eq("student_id", studentId).eq("rank", rank).in("code", asked),
    db.rpc("local_day", { p_student: studentId, p_at: now.toISOString() }),
  ]);
  if (e1 || e2 || e3) throw e1 ?? e2 ?? e3;
  const valid = new Set((real ?? []).map((r) => r.code as string));
  const before = new Map(((rows ?? []) as Memory[]).map((m) => [m.code, m]));
  const out = [];
  for (const code of asked) {
    // (a lesson also tests words of the ranks below, which are not this rank's to remember)
    if (!valid.has(code) || out.length >= MEMORY_MAX_ITEMS) continue;
    const next = await scheduleMemory(before.get(code)?.fsrs, grades.get(code)!, now);
    const mark = markAfter(before.get(code), missed.has(code), grades.get(code) === 3, today as string);
    out.push({ student_id: studentId, rank, code, ...next, ...mark, updated_at: now.toISOString() });
  }
  if (!out.length) return 0;
  const { error } = await db.from("item_memory").upsert(out, { onConflict: "student_id,rank,code" });
  if (error) throw error;
  return out.length;
}
